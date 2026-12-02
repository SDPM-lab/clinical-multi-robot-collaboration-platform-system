export const demoClock=Date.UTC(2026,10,30,4);
const slots=[
  ["C01","clean","離線",null,null],
  ["C02","clean","待命",69,"Waiting B"],
  ["M01","medical","待命",82,"Ward A"],
  ["M02","medical","忙碌",91,"Laboratory"],
  ["W01","ward","充電中",58,"Charging Station A"],
  ["W02","ward","充電中",48,"Charging Station A"],
  ["W03","ward","離線",null,null],
];
const robots=slots.map(([id,robotType,status,battery,location])=>({
  id,robotType,status,battery,location,levelName:"L1",hasTelemetry:status!=="離線",
  lastUpdate:status==="離線"?null:new Date(demoClock).toISOString(),
}));
export const taskApi={
  async getRobotSnapshot(){return {robots};},
  async getTaskRecords(){return [];},
};
