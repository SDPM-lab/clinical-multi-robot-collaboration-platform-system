const tasks = [
  ["T0009", "Medication delivery", "M02", "Pharmacy", "Ward A", "normal", "completed", "16:48", "16:51", "16:51", "16:55", 1],
  ["MS-0245", "Specimen Transport", "M02", "Ward B", "Laboratory", "urgent", "completed", "08:46", "08:50", "08:51", "09:00", 1],
  ["MS-0243", "Waste Collection", "C01", "Ward B", "Waste Return", "normal", "failed", "08:28", "08:35", "08:35", "08:40", 0],
  ["MS-0241", "Supply Delivery", "W01", "Pantry", "Ward A", "low", "cancelled", "08:10", "08:25", null, "08:18", null],
  ["MS-0239", "Document Delivery", "W02", "Nurse Station", "Ward B", "normal", "completed", "07:48", "08:00", "08:00", "08:08", 0],
  ["MS-0237", "Supply Delivery", "W03", "Pantry", "Ward B", "low", "completed", "07:25", "07:34", "07:37", "07:45", 3],
  ["MS-0234", "Medication Delivery", "M01", "Pharmacy", "Nurse Station", "high", "completed", "07:06", "07:15", "07:15", "07:24", 0],
  ["MS-0230", "Waste Collection", "C02", "Ward A", "Waste Return", "normal", "completed", "06:46", "06:50", "06:52", "07:03", 2],
  ["T0003", "Specimen Transport", "M02", "Ward A", "Laboratory", "high", "failed", "06:09", "06:15", "06:15", "06:18", 0],
  ["T0002", "Supply Delivery", "W01", "Pantry", "Ward B", "low", "failed", "05:49", "06:00", "06:00", "06:05", 0],
  ["T0001", "Document Delivery", "W02", "Ward A", "Nurse Station", "normal", "failed", "05:29", "05:35", "05:36", "05:40", 1],
];

function event(record, date, route = {}) {
  const [taskId, title, robotId, startLocation, endLocation, priority, status, created, scheduled, actual, finish, delayMinutes] = record;
  const time = value => value ? `${date}T${value}:00` : null;
  return {
    id: taskId, taskId, title, robotId, startLocation, endLocation, priority, status,
    start: time(actual ?? created), end: time(finish), backendRecord: true,
    createdAt: time(created), scheduledAt: time(scheduled), startedAt: time(actual),
    finishedAt: time(finish), delayMinutes, note: "",
    durationMinutes: actual ? (Date.parse(time(finish)) - Date.parse(time(actual))) / 60000 : null,
    ...route,
  };
}

export async function createHistorySource() {
  const response = await fetch("./generated/rmf-navigation.json");
  if (!response.ok) throw new Error("MediSync navigation data unavailable");
  const graph = await response.json();
  const reception = graph.namedWaypoints.find(point => point.name === "reception_back");
  const route = {
    sourceWaypoint: "pharmacy", destinationWaypoint: "ward_a_2",
    startPosition: { x: reception.x, y: reception.y },
  };
  const events = tasks.map((task, index) => event(task, "2026-11-29", index === 0 ? route : undefined));
  const prior = [1, 2, 3, 4, 5, 9].map(index => {
    const [id, ...record] = tasks[index];
    return event([`${id}-prior`, ...record], "2026-11-22");
  });
  return { value: { events: [...events, ...prior], robots: [] } };
}
