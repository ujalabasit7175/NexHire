class AgentPreconditionError(Exception):
    """Raised when an agent is asked to run before its approval gate / inputs are satisfied."""
