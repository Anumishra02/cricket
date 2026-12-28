import logging
import os
from functools import lru_cache
from threading import Lock

MODEL = "Qwen/Qwen2.5-0.5B-Instruct"
lock = Lock()


@lru_cache(maxsize=1)
def load():
    from peft import PeftModel
    from transformers import AutoModelForCausalLM, AutoTokenizer

    tokenizer = AutoTokenizer.from_pretrained(MODEL, local_files_only=True)
    base = AutoModelForCausalLM.from_pretrained(MODEL, local_files_only=True)
    return tokenizer, PeftModel.from_pretrained(
        base, os.environ["ADAPTER_PATH"], local_files_only=True
    ).eval()


def prompt(question, fact):
    return f"Answer with The result is followed by this exact fact and a period.\nQuestion: {question}\nFact: {fact}"


def format_answer(question, fact, max_tokens):
    if os.getenv("ADAPTER_PATH"):
        try:
            with lock:
                tok, model = load()
                text = tok.apply_chat_template(
                    [dict(role="user", content=prompt(question, fact))],
                    tokenize=False,
                    add_generation_prompt=True,
                )
                inputs = tok(text, return_tensors="pt")
                out = model.generate(**inputs, max_new_tokens=max_tokens, do_sample=False)
                candidate = tok.decode(
                    out[0, inputs.input_ids.shape[1] :], skip_special_tokens=True
                ).strip()
                if candidate in (fact + ".", "The result is " + fact + "."):
                    return candidate, True
        except Exception:
            logging.exception("Local model unavailable")
    return fact, False
