"""The route the selected text model answers on, which opencode's provider is chosen by."""

from typing import Literal

from sqlalchemy.orm import Session

from modules.llm.catalog.remote.manifest.lookup import CallRoute
from modules.llm.connections.call_route import connection_route
from modules.llm.connections.wire import Wire, connection_wire
from modules.llm.model_type import ModelType
from modules.llm.models import ProviderConnection, SelectedModel

# The routes the model endpoint has: the manifest's two, and Anthropic's
# Messages, which a connection answers on by its host, not by a manifest entry.
AgentRoute = CallRoute | Literal["messages"]


def agent_route(connection: ProviderConnection, model: str) -> AgentRoute:
    """Where opencode reaches a connection's model: Anthropic's own API on
    /messages, anything else where the manifest says."""
    if connection_wire(connection, model) is Wire.ANTHROPIC_MESSAGES:
        return "messages"
    return connection_route(connection, model)


def selected_call_route(session: Session) -> AgentRoute:
    """A local model is always /chat/completions; a remote one, as its connection says."""
    selected = session.get(SelectedModel, ModelType.TEXT_GEN)
    if selected is None or selected.connection_id is None:
        return "chat_completions"
    connection = session.get(ProviderConnection, selected.connection_id)
    if connection is None:
        return "chat_completions"
    return agent_route(connection, selected.name)
