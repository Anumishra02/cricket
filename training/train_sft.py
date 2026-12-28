from datasets import load_dataset
from peft import LoraConfig
from transformers import AutoModelForCausalLM, AutoTokenizer
from trl import SFTConfig, SFTTrainer

from agents.analyst import MODEL


def train():
    data = load_dataset(
        "json", data_files={"train": "train.jsonl", "validation": "validation.jsonl"}
    )
    tok = AutoTokenizer.from_pretrained(MODEL)
    model = AutoModelForCausalLM.from_pretrained(MODEL)
    adapter = LoraConfig(
        r=8,
        lora_alpha=16,
        lora_dropout=0.05,
        target_modules=["q_proj", "v_proj"],
        bias="none",
        task_type="CAUSAL_LM",
    )
    args = SFTConfig(
        output_dir="adapter",
        num_train_epochs=2,
        per_device_train_batch_size=2,
        gradient_accumulation_steps=8,
        learning_rate=2e-4,
        eval_strategy="epoch",
        save_strategy="epoch",
        report_to="none",
        seed=22,
    )
    trainer = SFTTrainer(
        model=model,
        processing_class=tok,
        peft_config=adapter,
        args=args,
        train_dataset=data["train"],
        eval_dataset=data["validation"],
    )
    trainer.train()
    trainer.save_model("adapter")


if __name__ == "__main__":
    train()
