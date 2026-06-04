import { Ionicons } from "@expo/vector-icons";
import { Text, View } from "react-native";
import { SystemNotification } from "../../types/systemnotification";

interface Props {
  item: SystemNotification;
}

const STATUS_CONFIG = {
  success: { icon: "checkmark-circle", color: "#15803d", bg: "#f0fdf4" },
  error: { icon: "close-circle", color: "#ef4444", bg: "#fff1f2" },
  warning: { icon: "warning", color: "#f59e0b", bg: "#fffbeb" },
  info: { icon: "information-circle", color: "#3b82f6", bg: "#eff6ff" },
} as const;

export default function NotificationItem({ item }: Props) {
  const isUnread = !item.is_read;
  const config =
    STATUS_CONFIG[item.type as keyof typeof STATUS_CONFIG] ??
    STATUS_CONFIG.info;

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "flex-start",
        paddingHorizontal: 12,
        paddingVertical: 10,
        backgroundColor: isUnread ? "#f9fafb" : "#fff",
        borderBottomWidth: 1,
        borderBottomColor: "#f3f4f6",
        gap: 10,
      }}
    >
      {/* Status icon */}
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 17,
          backgroundColor: config.bg,
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          marginTop: 2,
        }}
      >
        <Ionicons name={config.icon as any} size={18} color={config.color} />
      </View>

      {/* Content */}
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            <Text
              style={{
                flex: 1,
                fontSize: 11,
                color: "#6b7280",
                lineHeight: 15,
              }}
              numberOfLines={2}
            >
              {item.message}
            </Text>

            {isUnread && (
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: "#15803d",
                  marginLeft: 8,
                }}
              />
            )}
          </View>
        </View>

        <Text style={{ fontSize: 10, color: "#9ca3af", marginTop: 2 }}>
          {new Date(item.created_at).toLocaleString()}
        </Text>
      </View>
    </View>
  );
}
