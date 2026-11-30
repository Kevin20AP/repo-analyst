"""runner.py — run the agent headless (auto-approve) for the web service."""
import os
import uuid

from dotenv import load_dotenv
from langchain_mcp_adapters.client import MultiServerMCPClient
from langchain_mcp_adapters.tools import load_mcp_tools
from langchain_core.messages import SystemMessage, HumanMessage, AIMessage
from langgraph.types import Command
from langgraph.checkpoint.memory import MemorySaver

from agent import build_graph, SYSTEM_PROMPT, _text
from repo_tools import clone_repo

load_dotenv()


async def analyze(repo_url: str) -> dict:
    """Clone a repo, run the agent headless, and return the report + basic metrics."""
    path = clone_repo(repo_url)

    client = MultiServerMCPClient({
        "repo": {
            "command": "uv",
            "args": ["run", "python", "mcp_server.py"],
            "transport": "stdio",
            "env": {**os.environ, "REPO_PATH": str(path)},
        }
    })

    async with client.session("repo") as session:
        tools = await load_mcp_tools(session)
        app = build_graph(tools, MemorySaver())
        config = {"configurable": {"thread_id": str(uuid.uuid4())}, "recursion_limit": 50}

        result = await app.ainvoke(
            {"messages": [SystemMessage(content=SYSTEM_PROMPT),
                          HumanMessage(content="Analyze this repository.")],
             "steps": 0, "approved": False},
            config=config,
        )
        while "__interrupt__" in result:                        # auto-approve (no human)
            result = await app.ainvoke(Command(resume="approve"), config=config)

    messages = result["messages"]
    tool_calls = [tc["name"] for m in messages
                  if isinstance(m, AIMessage) and getattr(m, "tool_calls", None)
                  for tc in m.tool_calls]

    return {
        "report": _text(messages[-1].content),
        "steps": result.get("steps", 0),
        "tool_calls": len(tool_calls),
    }