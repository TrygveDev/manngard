# Fish Audio S2-Pro, kept loaded: works through jobs/fish-*.json. Run with fish/venv. Stop it with: touch jobs/fish.stop
# Same prompt, sampling and repetition rule as fish_speech/models/text2semantic/inference.py, but n takes of the same text at once.
# job: {"out": dir, "tag": "a", "n": 8, "seed": 1, "say": {"base_intro": "[tired] This is base. ..."}, "ref": [wav, ...], "ref_text": [words, ...], "temp": .7, "top_p": .7, "top_k": 30, "max": 1000}
import copy, sys, os, glob, json, time, traceback, torch, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)).replace('\\', '/'); sys.path.insert(0, HERE + '/fish/repo')
from loguru import logger; logger.remove()
from fish_speech.models.text2semantic import inference as F
from fish_speech.models.text2semantic import llama as M
from fish_speech.models.text2semantic.llama import DualARTransformer
slow = M.Attention.forward
def quick(self, x, freqs_cis, mask, input_pos=None):
    # One new token at a time: the heads that share keys are handed over as four questions to the same keys. Same sums, without copying the whole memory four times at every step.
    B, n, _ = x.shape
    if n > 1 or mask is None: return slow(self, x, freqs_cis, mask, input_pos)
    h, g, d = self.n_head, self.n_local_heads, self.head_dim; q, k, v = self.wqkv(x).split([h * d, g * d, g * d], -1); q, k, v = q.view(B, 1, h, d), k.view(B, 1, g, d), v.view(B, 1, g, d)
    if self.attention_qk_norm: q, k = self.q_norm(q), self.k_norm(k)
    q, k = M.apply_rotary_emb(q, freqs_cis), M.apply_rotary_emb(k, freqs_cis); k, v = self.kv_cache.update(input_pos, k.transpose(1, 2), v.transpose(1, 2)); L = mask.shape[-1]; S = k.shape[2]
    y = torch.nn.functional.scaled_dot_product_attention(q.view(B * g, 1, h // g, d), k.view(B * g, 1, S, d)[:, :, :L], v.view(B * g, 1, S, d)[:, :, :L], attn_mask=mask)
    return self.wo(y.reshape(B, 1, h * d))
M.Attention.forward = quick
from fish_speech.conversation import Conversation, Message
from fish_speech.content_sequence import TextPart, VQPart
from fish_speech.tokenizer import IM_END_TOKEN
J = HERE + '/jobs/'; CK = HERE + '/fish/s2-pro'; SEQ, B = int(os.environ.get('SEQ', 1600)), int(os.environ.get('BATCH', 8)); dev = 'cuda'; t0 = time.time()
m = DualARTransformer.from_pretrained(CK, load_weights=True, max_length=SEQ).to(device=dev, dtype=torch.bfloat16).eval()
with torch.device(dev): m.setup_caches(max_batch_size=B, max_seq_len=SEQ, dtype=torch.bfloat16)
IM = torch.inference_mode(); IM.__enter__(); codec = F.load_codec_model(CK + '/codec.pth', 'cpu', torch.float32)
for mod in codec.modules():  # it ships with masks for 25 minutes of sound, 3.8 GB; ours are under a minute
    for k, b in list(mod._buffers.items()):
        if b is not None and b.dim() == 2 and b.shape[0] == b.shape[1] and b.shape[0] > 4096: mod._buffers[k] = b[:4096, :4096].clone()
whole = codec; codec = copy.copy(whole); codec._modules = dict(whole._modules); codec.quantizer = copy.deepcopy(whole.quantizer); codec.decoder = copy.deepcopy(whole.decoder); codec.encoder = None  # reading a reference stays on the processor, only what makes sound goes on the graphics card
for k in ('pre_module', 'downsample'): setattr(codec.quantizer, k, None)
codec.quantizer.to(dev); codec.decoder.to(dev); torch.cuda.empty_cache(); c = m.config; tk = m.tokenizer; END = tk.get_token_id(IM_END_TOKEN)
bias = torch.full((c.vocab_size,), float('-inf'), device=dev); bias[c.semantic_begin_id:c.semantic_end_id + 1] = 0; bias[END] = 0
print('loaded', round(time.time() - t0), 's', round(torch.cuda.memory_allocated() / 1e9, 1), 'GB', flush=True)

def pick(logits, temp, top_p, top_k):  # logits [B, V], as logits_to_probs + multinomial_sample_one_no_sync
    s, i = torch.topk(logits.float(), top_k, dim=-1); cum = torch.cumsum(torch.softmax(logits.float(), -1).gather(-1, i), -1)
    cut = cum > top_p; cut[:, 0] = False; p = torch.softmax(s.masked_fill(cut, float('-inf')) / temp, -1)
    return i.gather(-1, torch.argmax(p / -torch.log(torch.rand_like(p)), -1, keepdim=True))[:, 0]

def prompt(text, refs, words):
    conv = Conversation()
    if refs:
        ws = [f'<|speaker:0|>{w}' for w in words]
        parts = [TextPart(text='convert the provided text to speech reference to the following:\n\nText:\n', cal_loss=False), TextPart(text='\n'.join(ws), cal_loss=False),
                 TextPart(text='\n\nSpeech:\n', cal_loss=False), VQPart(codes=torch.cat(refs, 1).cpu(), cal_loss=False)]
    else: parts = [TextPart(text='convert the provided text to speech', cal_loss=False)]
    conv.append(Message(role='system', parts=parts, cal_loss=False, add_im_start=True, add_im_end=True))
    conv.append(Message(role='user', parts=[TextPart(text='<|speaker:0|>' + text, cal_loss=False)], cal_loss=False, add_im_start=True, add_im_end=True))
    conv.append(Message(role='assistant', parts=[], cal_loss=False, modality='voice', add_im_start=True, add_im_end=False))
    return conv.encode_for_inference(tk, num_codebooks=c.num_codebooks)[0].to(dev)

@torch.inference_mode()
def gen(p, n, seed, temp=.7, top_p=.7, top_k=30, most=1000):
    t1 = time.time(); torch.manual_seed(seed); T = p.size(1); most = min(most, SEQ - T - 1); K = c.num_codebooks
    x = p[None].repeat(B, 1, 1).long(); pos = torch.arange(T, device=dev); win = torch.zeros((B, 10), dtype=torch.long, device=dev); out = []; done = torch.zeros(B, dtype=torch.bool, device=dev); done[n:] = True
    fast = [torch.tensor([i], device=dev) for i in range(K)]
    for step in range(most):
        r = m.forward_generate(x, pos, kv_len=T if step == 0 else min(SEQ, -(-(T + step) // 128) * 128)); lg = r.logits[:, -1] + bias
        a, hi = pick(lg, temp, top_p, top_k), pick(lg, 1.0, .9, top_k)
        a = torch.where((win == a[:, None]).any(1) & (a != END), hi, a); win = torch.cat([win[:, 1:], a[:, None]], 1); done |= a == END; row = [a]
        m.forward_generate_fast(r.hidden_states[:, -1:], fast[0]); b = (a - c.semantic_begin_id).clamp(0, c.codebook_size - 1); row.append(b)
        for k in range(1, K):
            l = m.forward_generate_fast(m.fast_embeddings(b), fast[k]); b = pick(l.reshape(B, -1), temp, top_p, top_k); row.append(b)
        x = torch.stack(row, 1)[:, :, None]; pos = torch.tensor([T + step], device=dev); out.append(x[:, :, 0])
        if step % 8 == 7 and bool(done.all()): break
        if step % 200 == 199: print('  step', step + 1, round(time.time() - t1, 1), 's', flush=True)
    y = torch.stack(out, 2); L = []
    for i in range(n):
        e = (y[i, 0] == END).nonzero(); L.append((y[i, 1:, :int(e[0]) if len(e) else y.size(2)], bool(len(e))))
    return L

enc = {}
def ref(w):
    if w not in enc: enc[w] = F.encode_audio(HERE + '/' + w, whole, 'cpu')
    return enc[w]
@torch.inference_mode()
def run(j):
    rs = [ref(w) for w in j.get('ref', [])]; O = HERE + '/' + j['out']; os.makedirs(O, exist_ok=True)
    for name, text in j['say'].items():
        p = prompt(text, rs, j.get('ref_text', [])); i = 0
        while i < j['n']:
            n = min(B, j['n'] - i); t = time.time(); L = gen(p, n, j.get('seed', 1) * 1000 + i, j.get('temp', .7), j.get('top_p', .7), j.get('top_k', 30), j.get('max', 1000)); s = 0
            torch.cuda.empty_cache()
            for k, (codes, ok) in enumerate(L):
                if codes.size(1) < 8: print('empty', name, i + k); continue
                w = F.decode_to_audio(codes.long(), codec).float().cpu().numpy(); s += len(w) / codec.sample_rate
                sf.write(f"{O}/{name}.{j['tag']}{i + k:02d}{'' if ok else '.cut'}.wav", w, codec.sample_rate)
            torch.cuda.empty_cache(); i += n; print(j['tag'], name, i, f'{s:.0f} s of speech in {time.time() - t:.0f} s, prompt {p.size(1)}, {torch.cuda.max_memory_allocated() / 1e9:.1f} GB', flush=True)
idle = time.time()
while not os.path.exists(J + 'fish.stop') and time.time() - idle < 900:  # lets go of the graphics card by itself
    q = sorted(glob.glob(J + 'fish-*.json'))
    if not q: time.sleep(.5); continue
    try: j = json.load(open(q[0], encoding='utf8')); os.replace(q[0], q[0] + '.now'); run(j)
    except Exception: traceback.print_exc()
    print('DONE', os.path.basename(q[0]), flush=True); os.replace(q[0] + '.now', q[0] + '.done') if os.path.exists(q[0] + '.now') else 0; idle = time.time()
print('bye')
