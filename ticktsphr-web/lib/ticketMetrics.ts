export type TicketMetricInput = {
  status?: string | null;
  priority?: string | null;
};

export function getTicketMetrics(tickets: TicketMetricInput[]) {
  const totalTickets = tickets.length;
  const resolvedTickets = tickets.filter((ticket) => ticket.status === "Resolved").length;
  const openTickets = tickets.filter((ticket) => ticket.status === "Open").length;
  const highPriorityTickets = tickets.filter(
    (ticket) => ticket.priority === "P1" || ticket.priority === "P2"
  ).length;
  // Shared operational definition: unresolved P1/P2 tickets require SLA attention.
  const slaRiskTickets = tickets.filter(
    (ticket) =>
      (ticket.priority === "P1" || ticket.priority === "P2") &&
      ticket.status !== "Resolved"
  ).length;

  return {
    totalTickets,
    openTickets,
    resolvedTickets,
    highPriorityTickets,
    slaRiskTickets,
    resolutionRate: totalTickets
      ? Math.round((resolvedTickets / totalTickets) * 100)
      : 0,
  };
}
