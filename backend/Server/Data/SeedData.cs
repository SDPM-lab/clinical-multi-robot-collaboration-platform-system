namespace Server.Data;

// 參考資料：機器人名冊與任務地點。透過 migration 寫入資料庫（HasData），
// 修改這裡的內容後須新增 migration 才會更新資料庫。
public static class SeedData
{
    // Id 與 PPO 的邏輯 ID 相同；RosName 為 ROS／RMF／PPO 訊息使用的名稱。
    public static readonly RobotRecord[] Robots =
    [
        Robot("C01", 1, "clean", ["waste_transport", "clothes_collection"]),
        Robot("C02", 2, "clean", ["waste_transport", "clothes_collection"]),
        Robot("M01", 3, "medical", ["specimen_delivery", "medication_delivery"]),
        Robot("M02", 4, "medical", ["specimen_delivery", "medication_delivery"]),
        Robot("W01", 5, "ward", ["medication_delivery", "ward_service"]),
        Robot("W02", 6, "ward", ["medication_delivery", "ward_service"]),
        Robot("W03", 7, "ward", ["medication_delivery", "ward_service"]),
    ];

    // Id 為 RMF 導航圖的 waypoint 名稱；SortIndex 與 PPO 的地點索引一致（/api/v1/place）。
    public static readonly PlaceRecord[] Places =
    [
        Place(0, "charging_station_2", "充電站 B", "charging"),
        Place(1, "ward_a_2", "病房 A", "ward"),
        Place(2, "ward_b_2", "病房 B", "ward"),
        Place(3, "consult_1_2", "門診 1 室", "clinic"),
        Place(4, "consult_2_2", "門診 2 室", "clinic"),
        Place(5, "consult_3_2", "門診 3 室", "clinic"),
        Place(6, "nurse_station", "護理站", "station"),
        Place(7, "blood_draw", "抽血區", "department"),
        Place(8, "x-ray", "X 光室", "department"),
        Place(9, "ultrasound_2", "超音波室", "department"),
        Place(10, "ecg_2", "心電圖室", "department"),
        Place(11, "therapy_room", "治療室", "department"),
        Place(12, "waste_return_2", "廢棄物回收區", "return_point"),
        Place(13, "clothes_return_2", "衣物回收區", "return_point"),
        Place(14, "pharmacy", "藥局", "department"),
        Place(15, "lab", "檢驗室", "department"),
    ];

    private static RobotRecord Robot(string id, int number, string robotType, List<string> capabilities) => new()
    {
        Id = id,
        RosName = $"hospital_robot_{number}",
        Name = id,
        RobotType = robotType,
        Model = "agibot_g1",
        Manufacturer = "Agibot",
        DescriptionPackage = "agibot_g1_description",
        LevelName = "L1",
        Capabilities = capabilities,
    };

    private static PlaceRecord Place(int sortIndex, string id, string name, string type) => new()
    {
        Id = id,
        Name = name,
        Type = type,
        LevelName = "L1",
        SortIndex = sortIndex,
    };
}
