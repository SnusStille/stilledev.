"""One isolated CPU job per request. Killing the worker cancels inference."""
import sys,json,os
from llama_cpp import Llama,LlamaGrammar
job=json.loads(sys.stdin.readline())
model=Llama(model_path=os.environ["BUDAI_GGUF"],n_ctx=4096,n_batch=256,n_threads=2,n_threads_batch=2,chat_format="chatml",verbose=False)
grammar=None
if job.get('schema'):
 grammar=LlamaGrammar.from_json_schema(json.dumps(job['schema']),verbose=False)
tokens=0
for event in model.create_chat_completion(messages=job["messages"],temperature=0.25,repeat_penalty=1.14,
 max_tokens=job["max"],grammar=grammar,stream=True):
 text=event['choices'][0]['delta'].get("content","")
 if text: print(json.dumps({"text":text}),flush=True)
 tokens+=1
print(json.dumps({"output":tokens,"input":model.n_tokens-tokens}),flush=True)
