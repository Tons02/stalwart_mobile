import { useReadNotificationMutation } from "@/redux/slices/notification";
import { SystemNotification } from "@/types/systemnotification";
import { getRouteFromModule } from "@/utils/notificationRoutes";
import { useRouter } from "expo-router";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";

interface Props {
  item: SystemNotification;
  onClose?: () => void;
}

export default function NotificationItem({ item, onClose }: Props) {
  const router = useRouter();
  const [readNotification, { isLoading }] = useReadNotificationMutation();

  const handlePress = async () => {
    try {
      console.log("item", item.id);
      if (!item.is_read) {
        await readNotification({
          notification_ids: [item.id],
        }).unwrap();
      }

      const route = getRouteFromModule(item.module);
      console.log("item.module", item.module);
      if (route) {
        onClose?.();
        router.push({
          pathname: route as any,
          params: { id: String(item.params.id) },
        });
      }
    } catch (error) {
      console.error("Failed to read notification:", JSON.stringify(error));
    }
  };

  return (
    <TouchableOpacity
      onPress={handlePress}
      disabled={isLoading}
      activeOpacity={0.7}
      style={{
        flexDirection: "row",
        alignItems: "flex-start",
        paddingHorizontal: 14,
        paddingVertical: 11,
        borderBottomWidth: 1,
        borderBottomColor: "#f3f4f6",
        backgroundColor: item.is_read ? "#fff" : "#f0fdf4",
        gap: 10,
      }}
    >
      {/* Icon circle */}
      <View
        style={{
          width: 32,
          height: 32,
          borderRadius: 16,
          backgroundColor: item.is_read ? "#e5e7eb" : "#dcfce7",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        {isLoading ? (
          <ActivityIndicator size={14} color="#15803d" />
        ) : (
          <Text style={{ fontSize: 14 }}>{item.is_read ? "🔔" : "🔔"}</Text>
        )}
      </View>

      {/* Text */}
      <View style={{ flex: 1, gap: 3 }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
          }}
        >
          <Text
            style={{
              flex: 1,
              fontSize: 12,
              color: "#111827",
              fontWeight: item.is_read ? "400" : "600",
              lineHeight: 17,
            }}
            numberOfLines={2}
          >
            {item.message}
          </Text>

          {!item.is_read && (
            <View
              style={{
                width: 7,
                height: 7,
                borderRadius: 4,
                backgroundColor: "#15803d",
              }}
            />
          )}
        </View>
        <Text style={{ fontSize: 10, color: "#9ca3af" }}>
          {new Date(item.created_at).toLocaleString("en-PH", {
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </Text>
      </View>
    </TouchableOpacity>
  );
}
