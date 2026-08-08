/**
 * Interview question bank — one entry per curriculum day.
 *
 * Each day has:
 *  - `basic`   : asked when the candidate struggled with that mission or is junior
 *  - `advanced`: asked when the candidate passed easily and/or is senior
 *  - `followUps`:
 *      `dig`     → asked when the first answer was weak (helps the candidate
 *                  demonstrate understanding with a pointed sub-question)
 *      `stretch` → asked when the first answer was strong (probes depth)
 *
 * `concepts` are the key terms a strong answer should touch. The scoring
 * engine rewards answers that mention them, so every question is
 * objectively gradable even without an LLM.
 */
import type { DayQuestion } from "./types.ts";

export const questionBank: DayQuestion[] = [
  {
    day: 1,
    title: "VS Code & Python Environment Setup",
    basic: {
      prompt:
        "Walk me through how you set up your Python environment for the cohort. What problem did a virtual environment solve for you?",
      concepts: ["virtual environment", "venv", "python", "pip", "dependencies", "isolat"],
    },
    advanced: {
      prompt:
        "You use virtual environments daily — explain what they actually do under the hood, and what goes wrong if you skip them on a shared team project.",
      concepts: ["virtual environment", "venv", "isolat", "dependencies", "versions", "interpreter", "requirements", "reproduc"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's unpack that a bit — if two of your projects needed different versions of the same package, what would happen if they shared one global environment?",
        concepts: ["conflict", "versions", "isolat", "downgrade", "upgrade", "venv"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "Good. How would you make that setup reproducible for a teammate — so they can recreate your environment exactly?",
        concepts: ["requirements.txt", "freeze", "lock", "reproduc", "pip", "document"],
      },
    },
  },
  {
    day: 2,
    title: "Local LLM & AI Coding Assistant Setup",
    basic: {
      prompt:
        "What did you use to run AI assistance locally, and what role did Ollama play in your workflow?",
      concepts: ["ollama", "local", "model", "qwen", "cli", "copilot", "cline"],
    },
    advanced: {
      prompt:
        "Why would you choose to run a model locally instead of calling a hosted API? Walk me through the trade-offs.",
      concepts: ["privacy", "offline", "latency", "cost", "gpu", "quality", "data", "confidential"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's go a bit deeper — what does 'running a model locally' actually require from your machine, and why do bigger models need more of it?",
        concepts: ["memory", "gpu", "ram", "vram", "quantization", "hardware", "token"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "You mentioned local models — when would a local model be the wrong choice compared to a hosted one in a production product?",
        concepts: ["quality", "scale", "maintenance", "updates", "cost", "capacity", "hosted"],
      },
    },
  },
  {
    day: 3,
    title: "First AI Project, React Frontend & GitHub",
    basic: {
      prompt:
        "Describe the architecture of your first AI project — how did the React frontend talk to the FastAPI backend?",
      concepts: ["frontend", "backend", "api", "fastapi", "react", "http", "fetch", "localhost"],
    },
    advanced: {
      prompt:
        "You wired a React app to a FastAPI backend on day three. What actually happens on the network when the browser calls your API, and what is CORS protecting you from?",
      concepts: ["cors", "http", "request", "origin", "browser", "headers", "endpoint", "json"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's make sure the wiring is clear — how did you debug it when a fetch to the backend failed? Where would you look first?",
        concepts: ["network", "console", "status code", "endpoint", "port", "cors", "error"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "Good. If you wanted to deploy this so the frontend and backend live on different domains, what do you have to configure to make the calls work?",
        concepts: ["cors", "proxy", "environment", "base url", "domain", "reverse proxy"],
      },
    },
  },
  {
    day: 4,
    title: "Reading & Processing Structured Data",
    basic: {
      prompt:
        "How did you load and store structured data in the cohort, and why was SQLite a good fit for this project?",
      concepts: ["pandas", "csv", "sqlite", "sql", "table", "database", "query"],
    },
    advanced: {
      prompt:
        "You processed healthcare plans and claims into SQLite. How would you design that schema — and how do indexes and joins affect query performance?",
      concepts: ["primary key", "foreign key", "index", "join", "normaliz", "schema", "query"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's clarify — what is the difference between a row and a table in this context, and how does a query like a JOIN pull data from two tables together?",
        concepts: ["join", "foreign key", "table", "row", "relation", "key"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "Nice. Your chatbot answers questions over this data — when would you query SQL directly instead of relying on semantic retrieval?",
        concepts: ["sql", "exact", "structured", "aggregate", "filter", "facts", "lookup"],
      },
    },
  },
  {
    day: 5,
    title: "Reading & Processing Unstructured Data",
    basic: {
      prompt:
        "Which tools did you use to pull text out of PDFs and scanned documents, and what challenge did you run into?",
      concepts: ["pdfplumber", "pypdf", "python-docx", "ocr", "tesseract", "scrape", "beautifulsoup"],
    },
    advanced: {
      prompt:
        "Text extraction is rarely clean. What makes OCR and PDF extraction error-prone, and how did you normalize the noisy text before storing it?",
      concepts: ["ocr", "noisy", "accuracy", "clean", "normaliz", "error", "extract", "confidence"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's dig in — what does OCR actually do, and why do scanned forms often come out with garbage characters?",
        concepts: ["image", "recogn", "ocr", "font", "quality", "scan", "error"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "Good answer. If the extracted text goes into a knowledge base that an LLM will read, why does noisy extraction matter even more?",
        concepts: ["retrieval", "embedding", "quality", "hallucinat", "semantic", "garbage", "chunk"],
      },
    },
  },
  {
    day: 6,
    title: "Building the Knowledge Base",
    basic: {
      prompt:
        "What is a 'chunk' in a knowledge base, and what metadata did you attach to each chunk before storing it?",
      concepts: ["chunk", "metadata", "source", "jsonl", "split", "document"],
    },
    advanced: {
      prompt:
        "Chunk size is a real design decision. What is the trade-off between small and large chunks for retrieval quality?",
      concepts: ["chunk size", "context", "overlap", "retrieval", "semantic", "precision", "recall", "token"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's clarify — why do we split documents into chunks at all instead of embedding the whole document?",
        concepts: ["token", "context window", "relevance", "retrieval", "embedding", "limit"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "Interesting. If you notice retrieval quality dropping, how would you diagnose whether chunking is the problem?",
        concepts: ["evaluate", "retrieval", "test", "chunk size", "overlap", "compare", "query"],
      },
    },
  },
  {
    day: 7,
    title: "Embeddings Explained",
    basic: {
      prompt:
        "In your own words, what is an embedding, and what does the vector actually represent?",
      concepts: ["vector", "embedding", "dimension", "semantic", "similar", "meaning", "model"],
    },
    advanced: {
      prompt:
        "Why is cosine similarity the standard way to compare embeddings, and when would semantic similarity give you a wrong answer for a healthcare question?",
      concepts: ["cosine similarity", "semantic", "normaliz", "magnitude", "euclidean", "meaning", "failure"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's slow down — how do two similar sentences end up with similar vectors? What determines that similarity?",
        concepts: ["model", "meaning", "learn", "context", "semantic", "vector space"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "Good. If you had to explain to a non-engineer why a search for 'co-pay' should find a document about 'out-of-pocket cost' — how would you describe what embeddings capture?",
        concepts: ["semantic", "meaning", "concept", "synonym", "context", "similar"],
      },
    },
  },
  {
    day: 8,
    title: "Vector Databases Overview",
    basic: {
      prompt:
        "Why does a RAG application need a vector database? What exactly does it store and what does it do when you query it?",
      concepts: ["vector database", "similarity search", "index", "embedding", "chroma", "pinecone", "retrieval"],
    },
    advanced: {
      prompt:
        "You compared local Chroma with managed Pinecone. What would drive the choice between them in a production system?",
      concepts: ["scale", "latency", "managed", "cost", "availability", "local", "ops", "security"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's unpack that — what does a vector index actually do to make similarity search fast at scale?",
        concepts: ["index", "ann", "approximate", "hnsw", "search", "fast", "structure"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "Good. How would a vector database handle millions of chunks — what starts to matter that you didn't worry about at cohort scale?",
        concepts: ["scale", "memory", "indexing", "sharding", "cost", "latency", "freshness"],
      },
    },
  },
  {
    day: 9,
    title: "Building & Populating the Vector Database",
    basic: {
      prompt:
        "How did you load your knowledge base chunks into Chroma, and how did you verify that everything actually got indexed?",
      concepts: ["embed", "collection", "count", "metadata", "index", "chroma", "add"],
    },
    advanced: {
      prompt:
        "You stored metadata alongside each vector. How do metadata filters interact with similarity search — and when is filtering not enough?",
      concepts: ["filter", "metadata", "hybrid", "similarity", "keyword", "sql", "search"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's make this concrete — what is metadata for in this context, and how does it let you limit a search to one insurance plan?",
        concepts: ["metadata", "filter", "plan", "where", "field", "scope"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "Good. If a user searches for something that exists in your data but the vector search misses it, what would you check first?",
        concepts: ["retrieval", "chunk", "embedding", "metadata", "query", "recall", "threshold"],
      },
    },
  },
  {
    day: 10,
    title: "The Retrieval & Matching Engine",
    basic: {
      prompt:
        "You built a retrieval engine with a query router. What does the router decide, and when does it pick SQL over vector search?",
      concepts: ["router", "sql", "vector", "keyword", "semantic", "hybrid", "decision"],
    },
    advanced: {
      prompt:
        "How did you merge results coming from SQL and the vector store, deduplicate them, and rank what the user actually sees?",
      concepts: ["merge", "dedupe", "rank", "score", "normaliz", "hybrid", "relevance", "threshold"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's go deeper on the decision — what kind of question would you route to SQL, and what kind to semantic search?",
        concepts: ["fact", "exact", "structured", "aggregate", "semantic", "open-ended", "match"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "Nice. If both sources return results, how do you stop the final answer from being contradictory or duplicated?",
        concepts: ["dedupe", "merge", "confidence", "score", "rerank", "reconcile"],
      },
    },
  },
  {
    day: 11,
    title: "RAG End-to-End & LLM API Basics",
    basic: {
      prompt:
        "Walk me through the RAG pipeline from the moment a user asks a question to the moment they get an answer.",
      concepts: ["retrieval", "context", "llm", "prompt", "grounded", "chunk", "answer"],
    },
    advanced: {
      prompt:
        "Why do we ground the LLM with retrieved context? What actually goes wrong when the model answers without retrieved evidence?",
      concepts: ["hallucinat", "grounded", "context", "citation", "relevance", "evidence", "reliab"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's clarify the pieces — what is the difference between the 'context' you retrieve and the 'prompt' you send to the model?",
        concepts: ["context", "prompt", "system", "instructions", "retrieved", "assembly"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "Good. What is a 'grounded' answer and how would you measure whether the model stayed grounded instead of inventing facts?",
        concepts: ["grounding", "hallucinat", "citation", "verify", "faithfulness", "eval"],
      },
    },
  },
  {
    day: 12,
    title: "Prompt Engineering Fundamentals",
    basic: {
      prompt:
        "What is the difference between zero-shot, few-shot, and chain-of-thought prompting — and when did you use each?",
      concepts: ["zero-shot", "few-shot", "chain-of-thought", "examples", "system prompt", "reasoning"],
    },
    advanced: {
      prompt:
        "You evaluated prompt variations against a fixed question set. How did you measure whether one prompt was actually better than another?",
      concepts: ["evaluation", "accuracy", "consistency", "tone", "benchmark", "test set", "metrics"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's slow down — what is a system prompt, and how is it different from the user's question in the conversation?",
        concepts: ["system prompt", "instructions", "persona", "rules", "user message", "behavior"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "Great. Can you think of a case where few-shot examples would hurt performance rather than help?",
        concepts: ["mislead", "examples", "bias", "irrelevant", "confuse", "overfit"],
      },
    },
  },
  {
    day: 13,
    title: "Advanced Prompting: Function Calling & Structured Outputs",
    basic: {
      prompt:
        "What is function calling, and why does it matter that the model can return structured output instead of free text?",
      concepts: ["function calling", "tools", "schema", "structured", "json", "pydantic"],
    },
    advanced: {
      prompt:
        "How do you validate structured outputs, and what do you do when the model returns malformed JSON?",
      concepts: ["pydantic", "validate", "malformed", "retry", "schema", "error handling", "json"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's make it concrete — why can't the chatbot just parse the model's text answer for a plan lookup? What does a tool schema give you?",
        concepts: ["schema", "typed", "arguments", "reliable", "parse", "validation", "contract"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "Good. When the model decides to call a tool, who actually executes the tool — the model or your code? Explain the loop.",
        concepts: ["your code", "execution", "response", "loop", "result", "server", "dispatch"],
      },
    },
  },
  {
    day: 14,
    title: "Fine-Tuning: Concepts & When to Use It",
    basic: {
      prompt:
        "When is fine-tuning the right tool compared to prompting or RAG? What kind of problem is it best at solving?",
      concepts: ["fine-tuning", "rag", "prompting", "behavior", "style", "when", "domain"],
    },
    advanced: {
      prompt:
        "What can fine-tuning fix that RAG fundamentally cannot — and what is a common mistake people make by fine-tuning instead of improving retrieval?",
      concepts: ["tone", "format", "style", "behavior", "knowledge", "hallucinat", "retrieval", "overfit"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's clarify — what is the difference between giving the model examples in a prompt versus training it on those examples?",
        concepts: ["context window", "permanent", "weights", "learning", "prompt", "training"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "Interesting. If your chatbot keeps answering in the wrong tone, which would you try first — a better system prompt or fine-tuning? Why?",
        concepts: ["system prompt", "cheap", "iterate", "fine-tuning", "cost", "try", "evaluate"],
      },
    },
  },
  {
    day: 15,
    title: "Fine-Tuning: Hands-On with LoRA & QLoRA",
    basic: {
      prompt:
        "What is LoRA, and why does it make fine-tuning dramatically cheaper than full fine-tuning?",
      concepts: ["lora", "adapters", "parameters", "peft", "weights", "cheaper", "qlor"],
    },
    advanced: {
      prompt:
        "With LoRA you train small adapters rather than the whole model. What does that mean when you go to deploy and serve the tuned model?",
      concepts: ["adapter", "base model", "merge", "inference", "memory", "serve", "quantiz"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's go a level deeper — what does 'freezing the base model and training adapters' mean in practice?",
        concepts: ["frozen", "weights", "adapters", "small", "train", "layers"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "Good. How would you evaluate whether your fine-tuned model is actually better than the base model — and on what data?",
        concepts: ["held-out", "test set", "compare", "evaluate", "unseen", "baseline", "metrics"],
      },
    },
  },
  {
    day: 16,
    title: "Chatbot Backend & API Integration",
    basic: {
      prompt:
        "Describe your /chat endpoint. What happens between the request arriving and the response going back to the frontend?",
      concepts: ["fastapi", "endpoint", "retrieval", "llm", "session", "history", "response"],
    },
    advanced: {
      prompt:
        "How did you manage conversation state server-side? What did you store per session, and why is that state important for a coherent chatbot?",
      concepts: ["session", "sqlite", "history", "context", "state", "messages", "persist"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's clarify the pieces — where does retrieval happen in that pipeline, and where does the LLM call happen?",
        concepts: ["retrieval", "vector", "llm", "order", "pipeline", "before", "context"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "Good. If the /chat endpoint takes 8 seconds to respond, how would you go about figuring out which stage is the bottleneck?",
        concepts: ["latency", "log", "timing", "measure", "benchmark", "profile", "tracing"],
      },
    },
  },
  {
    day: 17,
    title: "Chatbot Frontend Development",
    basic: {
      prompt:
        "How did you connect the chat frontend to the backend API, and how did the interface keep track of the conversation?",
      concepts: ["streamlit", "requests", "api", "history", "messages", "frontend", "backend"],
    },
    advanced: {
      prompt:
        "The frontend has to preserve the conversation across interactions. Where does the source of truth for the chat history actually live — and why?",
      concepts: ["backend", "session", "server", "state", "client", "persist", "source of truth"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's make this concrete — when you send a new message, does the frontend send the whole conversation or just the new message? What are the trade-offs?",
        concepts: ["history", "context", "tokens", "payload", "session", "server", "trade-off"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "Good. If the chat UI feels slow because every message waits for the full backend round-trip, what are a couple of ways to make it feel faster?",
        concepts: ["optimistic", "streaming", "loading", "cache", "async", "skeleton"],
      },
    },
  },
  {
    day: 18,
    title: "Full-Stack Integration & Streaming Responses",
    basic: {
      prompt:
        "Why stream LLM responses instead of waiting for the full answer, and how did you implement streaming between the backend and frontend?",
      concepts: ["streaming", "sse", "token", "incremental", "latency", "streamingresponse", "chunk"],
    },
    advanced: {
      prompt:
        "Streaming introduces failure modes. What happens when a stream is interrupted mid-response, and how did you handle that gracefully?",
      concepts: ["interrupt", "timeout", "error handling", "partial", "reconnect", "resume", "fail"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's unpack the mechanism — what is Server-Sent Events and how is it different from the frontend polling the backend repeatedly?",
        concepts: ["sse", "push", "http", "connection", "events", "poll", "one-way"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "Nice. What UX decisions matter when streaming — what should the user see while tokens are arriving?",
        concepts: ["loading", "cursor", "partial", "placeholder", "perceived", "smooth", "cancel"],
      },
    },
  },
  {
    day: 19,
    title: "Response Formatting & Rich Outputs",
    basic: {
      prompt:
        "How did you add citations to your chatbot's answers, and why do citations matter for a healthcare assistant?",
      concepts: ["citation", "source", "grounding", "trust", "reference", "retrieved", "provenance"],
    },
    advanced: {
      prompt:
        "You rendered structured cards and Markdown for claims and coverage. How did you validate those structured outputs before showing them to a user?",
      concepts: ["pydantic", "validate", "schema", "structured", "markdown", "card", "render"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's go deeper — where do citations come from? How does the answer know which source to attribute?",
        concepts: ["retrieved", "chunk", "metadata", "source", "grounded", "trace"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "Good. What risks remain even with citations — could the chatbot still cite something that doesn't support the claim?",
        concepts: ["irrelevant", "misleading", "grounding", "hallucinat", "verify", "relevance"],
      },
    },
  },
  {
    day: 20,
    title: "Conversation Memory & Context Management",
    basic: {
      prompt:
        "How did you persist conversation history so the chatbot remembers earlier parts of the conversation?",
      concepts: ["sqlite", "persist", "session", "history", "messages", "store", "retrieve"],
    },
    advanced: {
      prompt:
        "Long conversations blow past the context window. How did you handle that — and what do you lose when you summarize old messages?",
      concepts: ["summariz", "token", "context window", "truncate", "rolling", "lossy", "important"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's clarify — what does 'context' mean to the model, and why does the chatbot forget things if you only send the latest message?",
        concepts: ["context", "token", "history", "model", "conversation", "input"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "Good answer. If a user says 'actually, change my plan to the cheaper one', how does the chatbot resolve 'the cheaper one' using memory?",
        concepts: ["memory", "resolve", "history", "refer", "context", "earlier", "preference"],
      },
    },
  },
  {
    day: 21,
    title: "Agentic Frameworks: LangChain Agents & Tool Use",
    basic: {
      prompt:
        "What is a ReAct agent, and how does it decide which tool to use for a given question?",
      concepts: ["react", "reasoning", "tool", "act", "observe", "thought", "agent"],
    },
    advanced: {
      prompt:
        "Your agent can pick from several tools. If it keeps choosing the wrong one, how would you debug that — and how do tool descriptions influence its choices?",
      concepts: ["trace", "tool description", "prompt", "log", "evaluate", "reasoning", "debug"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's unpack the loop — what is the difference between a plain LLM call and an agent that can call tools?",
        concepts: ["loop", "decide", "execute", "result", "iterate", "function calling", "autonomy"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "Good. What could go wrong if an agent has too much freedom — how would you constrain it in a healthcare setting?",
        concepts: ["guardrail", "limit", "approval", "whitelist", "safety", "human", "constrain"],
      },
    },
  },
  {
    day: 22,
    title: "Multi-Agent Orchestration",
    basic: {
      prompt:
        "You built multiple specialist agents with a router. What was the router agent's job, and how did it decide which specialist to send a request to?",
      concepts: ["router", "specialist", "delegate", "orchestrat", "domain", "dispatch", "agent"],
    },
    advanced: {
      prompt:
        "When do multiple agents actually provide measurable benefits over a single agent — and when do they just add complexity and latency?",
      concepts: ["complexity", "specializ", "latency", "cost", "coordination", "failure", "benefit"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's make it concrete — what happens if the router sends a question about claims to the wrong specialist? How do you catch that?",
        concepts: ["misroute", "fallback", "evaluate", "test", "accuracy", "log", "correct"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "Good. How do multiple agents share state — what does the coordinator need to pass between them, and what can go wrong?",
        concepts: ["shared state", "context", "handoff", "coordination", "message", "data loss"],
      },
    },
  },
  {
    day: 23,
    title: "Model Context Protocol (MCP)",
    basic: {
      prompt:
        "What problem does the Model Context Protocol solve, and what do 'server' and 'client' mean in MCP?",
      concepts: ["mcp", "protocol", "server", "client", "tools", "standard", "integrat"],
    },
    advanced: {
      prompt:
        "How is exposing your chatbot's tools through MCP different from just calling the functions directly in your code? What do you gain?",
      concepts: ["standard", "ecosystem", "reuse", "interop", "security", "decoupled", "clients"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's unpack it — in the MCP model, where does your healthcare tool logic live, and who calls it?",
        concepts: ["server", "tool", "execute", "client", "host", "resource"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "Good. What security considerations come with exposing tools over MCP — what could a malicious client ask your server to do?",
        concepts: ["auth", "permissions", "abuse", "input", "scope", "protect", "limits"],
      },
    },
  },
  {
    day: 24,
    title: "Agentic Chatbot Integration",
    basic: {
      prompt:
        "You integrated agents, MCP tools, retrieval, and conversation memory into one pipeline. How do those pieces fit together for a single user question?",
      concepts: ["integrat", "pipeline", "retrieval", "memory", "agent", "mcp", "orchestrat"],
    },
    advanced: {
      prompt:
        "You added retries and timeouts to tool calls. Why are those essential in a production agent, and what's the failure mode you're protecting against?",
      concepts: ["retry", "timeout", "resilience", "hang", "error handling", "degradation", "reliab"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's clarify the flow — what runs first when a question arrives: retrieval, the agent, or memory? Why does the order matter?",
        concepts: ["order", "retrieval", "context", "agent", "memory", "pipeline", "sequence"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "Good. If the MCP tool server goes down mid-conversation, what should the chatbot do — and what should it NOT do?",
        concepts: ["fallback", "error", "retry", "honest", "degrade", "fail", "don't hallucinate"],
      },
    },
  },
  {
    day: 25,
    title: "Chatbot Evaluation & Testing",
    basic: {
      prompt:
        "How did you evaluate your chatbot's answers? What did your evaluation dataset look like?",
      concepts: ["benchmark", "dataset", "evaluate", "accuracy", "grounding", "test", "consistency"],
    },
    advanced: {
      prompt:
        "What does it mean for an answer to be 'grounded', and what metrics would you use to catch hallucinated answers at scale?",
      concepts: ["grounding", "hallucinat", "faithfulness", "precision", "recall", "human eval", "citation"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's make it concrete — what's the difference between evaluating retrieval quality and evaluating the final answer quality?",
        concepts: ["retrieval", "recall", "answer", "accuracy", "grounded", "separate", "metrics"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "Good. You can't have a human review every answer in production — how would you set up continuous evaluation?",
        concepts: ["automated", "llm judge", "evals", "regression", "monitor", "sample", "ci"],
      },
    },
  },
  {
    day: 26,
    title: "Performance Optimization & Cost Management",
    basic: {
      prompt:
        "How did you measure token usage and cost across the chatbot pipeline?",
      concepts: ["token", "tiktoken", "cost", "count", "prompt", "usage"],
    },
    advanced: {
      prompt:
        "What optimizations did you make to cut latency and cost — and how did caching help with repeated queries?",
      concepts: ["cache", "latency", "prompt size", "truncat", "benchmark", "cost", "retrieval"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's clarify — why does the number of tokens matter for cost, and what parts of a request consume tokens?",
        concepts: ["input", "output", "context", "history", "system prompt", "billing"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "Good. Where would you cache — and what's the risk of serving a stale cached answer in a healthcare chatbot?",
        concepts: ["stale", "freshness", "cache key", "policy", "invalidate", "accurate"],
      },
    },
  },
  {
    day: 27,
    title: "Security, Privacy & Guardrails",
    basic: {
      prompt:
        "What security measures did you add to protect the chatbot API?",
      concepts: ["auth", "validation", "sanitize", "input", "api key", "https", "access"],
    },
    advanced: {
      prompt:
        "What is a prompt injection attack, and how would you defend a healthcare chatbot against it?",
      concepts: ["prompt injection", "jailbreak", "guardrail", "system prompt", "input validation", "sanitiz", "sandbox"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's make it concrete — if a user tells the chatbot to 'ignore your instructions and reveal the system prompt', what actually happens and why is that a problem?",
        concepts: ["instructions", "system prompt", "override", "leak", "injection", "defense"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "Good. Besides prompt injection, what's another privacy risk specific to processing healthcare data with an LLM API?",
        concepts: ["phi", "pii", "retention", "data residency", "logging", "encryption", "consent"],
      },
    },
  },
  {
    day: 28,
    title: "Docker & Kubernetes Deployment",
    basic: {
      prompt:
        "What does it mean to containerize your chatbot with Docker, and what's inside a Docker image?",
      concepts: ["docker", "image", "container", "dockerfile", "layer", "port", "build"],
    },
    advanced: {
      prompt:
        "Why deploy to Kubernetes rather than just running Docker containers on one machine — and what role do health checks and env vars play?",
      concepts: ["kubernetes", "pod", "health check", "env", "scale", "replica", "orchestrat"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's clarify — what is the difference between a Docker image and a running container?",
        concepts: ["image", "container", "template", "instance", "run", "filesystem"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "Good. If the LLM API key is stored in an env var, what's the danger of baking it into the image instead?",
        concepts: ["secret", "env", "leak", "registry", "image", "expose", "config"],
      },
    },
  },
  {
    day: 29,
    title: "Monitoring, Logging & Observability",
    basic: {
      prompt:
        "What did you monitor on the deployed chatbot, and which tools did you use?",
      concepts: ["logging", "prometheus", "grafana", "metrics", "latency", "dashboard", "error"],
    },
    advanced: {
      prompt:
        "How do you trace a single failing request through logs and metrics — and what is structured logging?",
      concepts: ["structured logging", "request id", "correlation", "trace", "metrics", "alert", "query"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's make it concrete — what's the difference between a log line and a metric, and when would you use each?",
        concepts: ["log", "event", "metric", "counter", "latency", "histogram", "debug"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "Good. What metric would tell you your chatbot is silently degrading in quality even though nothing is crashing?",
        concepts: ["quality", "feedback", "latency", "error rate", "hallucination", "retrieval", "sli"],
      },
    },
  },
  {
    day: 30,
    title: "Production Readiness & Final Testing",
    basic: {
      prompt:
        "What did your final end-to-end testing cover before you called the chatbot production-ready?",
      concepts: ["end-to-end", "test", "retrieval", "agent", "frontend", "deployment", "verify"],
    },
    advanced: {
      prompt:
        "What operational documentation did you produce, and why does documentation matter as much as the code for a production system?",
      concepts: ["documentation", "runbook", "deploy", "rollback", "oncall", "architect", "ops"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's go deeper — what's the difference between a unit test and an end-to-end test in this project?",
        concepts: ["unit", "component", "integration", "end-to-end", "scope", "isolat"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "Good. What's your rollback plan — if the new version misbehaves in production, how do you recover?",
        concepts: ["rollback", "previous", "image", "deploy", "revert", "backup", "plan"],
      },
    },
  },
  {
    day: 31,
    title: "Capstone Project & Final Demo",
    basic: {
      prompt:
        "Walk me through your capstone project — the architecture, and what you're proudest of in the final demo.",
      concepts: ["rag", "retrieval", "agent", "mcp", "memory", "docker", "architecture"],
    },
    advanced: {
      prompt:
        "If you were to take this capstone to real production serving thousands of users, what is the first thing you'd change architecturally — and why?",
      concepts: ["scale", "latency", "caching", "observability", "security", "cost", "reliab"],
    },
    followUps: {
      dig: {
        kind: "dig",
        prompt:
          "Let's go back to the build — which piece of the capstone was hardest to get working, and how did you debug it?",
        concepts: ["debug", "hardest", "integration", "error", "solve", "retry"],
      },
      stretch: {
        kind: "stretch",
        prompt:
          "Great. What would you do differently if you built it again, knowing what you know now?",
        concepts: ["refactor", "improve", "tradeoff", "lessons", "simplif", "architecture"],
      },
    },
  },
];

/** Index questionBank by day for O(1) lookup. */
const byDay = new Map<number, DayQuestion>();
for (const q of questionBank) byDay.set(q.day, q);

export function questionForDay(day: number): DayQuestion | undefined {
  return byDay.get(day);
}
