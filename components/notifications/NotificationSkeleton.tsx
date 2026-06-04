import { View } from "react-native";

export default function NotificationSkeleton() {
  return (
    <>
      {[1, 2, 3, 4, 5].map((i) => (
        <View
          key={i}
          style={{
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 14,
            paddingVertical: 12,
            borderBottomWidth: 1,
            borderBottomColor: "#f3f4f6",
            gap: 10,
          }}
        >
          <View
            style={{
              width: 32,
              height: 32,
              borderRadius: 16,
              backgroundColor: "#e5e7eb",
            }}
          />
          <View style={{ flex: 1, gap: 6 }}>
            <View
              style={{
                width: "50%",
                height: 9,
                borderRadius: 4,
                backgroundColor: "#e5e7eb",
              }}
            />
            <View
              style={{
                width: "80%",
                height: 8,
                borderRadius: 4,
                backgroundColor: "#f3f4f6",
              }}
            />
          </View>
        </View>
      ))}
    </>
  );
}
