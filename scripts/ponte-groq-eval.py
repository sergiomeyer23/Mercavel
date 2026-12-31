#!/usr/bin/env python3
"""Ponte de eval ao vivo: chama a Groq pelo conector custom.groq com o modelo
escolhido pelo harness (argumento), sem tocar no helper oficial do conector.

Por que existe: a conta da Groq do Sérgio NÃO tem acesso ao modelo configurado
em produção (`llama-3.3-70b-versatile` responde 404 model_not_found; a lista
de /models da conta, conferida em 31/12/2026, traz 11 modelos, sem ele). O
harness de eval mede então o caminho LLM ao vivo com o modelo mais forte que
a conta alcança (`openai/gpt-oss-120b`), deixando o desvio registrado.

Uso: ponte-groq-eval.py <modelo> <payload.json>
  payload.json: {"sistema": "...", "usuario": "..."}
Imprime o JSON cru da completion (com usage). Erro HTTP: imprime o corpo no
stderr e sai com código 3. A credencial vai só via surrogate do conector —
nunca aparece neste arquivo, em argumento ou na saída.
"""
import json, sys, urllib.error, urllib.request
sys.path.insert(0, "/opt/muse/skills/custom-connector-setup/bin")
from dynamic_credentials import add_surrogate_to_request, read_json_response

BASE = "https://api.groq.com/openai/v1"

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise RuntimeError("redirect refused, verify the endpoint")

def main() -> int:
    modelo, caminho = sys.argv[1], sys.argv[2]
    with open(caminho, encoding="utf-8") as f:
        entrada = json.load(f)
    payload = {
        "model": modelo,
        "temperature": 0.1,
        "max_tokens": 1000,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": entrada["sistema"]},
            {"role": "user", "content": entrada["usuario"]},
        ],
    }
    req = urllib.request.Request(
        BASE + "/chat/completions",
        data=json.dumps(payload).encode(),
        headers={
            "Content-Type": "application/json",
            # Sem UA de navegador, o Cloudflare da Groq barra (erro 1010, 403).
            "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
        },
    )
    add_surrogate_to_request(req, "custom.groq", allowed_hosts=["api.groq.com"])
    try:
        with urllib.request.build_opener(NoRedirect()).open(req, timeout=60) as r:
            print(json.dumps(read_json_response(r)))
            return 0
    except urllib.error.HTTPError as e:
        print(e.read().decode("utf-8", "replace")[:500], file=sys.stderr)
        print(f"HTTP {e.code}", file=sys.stderr)
        return 3

if __name__ == "__main__":
    sys.exit(main())
