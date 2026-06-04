import { Ionicons } from "@expo/vector-icons";
import NetInfo from "@react-native-community/netinfo";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  Pressable,
  StatusBar,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useLazyGetNotificationQuery } from "../../redux/slices/notification";
import {
  NotificationApiResponse,
  SystemNotification,
} from "../../types/systemnotification";
import NotificationItem from "./NotificationItem";
import NotificationSkeleton from "./NotificationSkeleton";

const PANEL_WIDTH = 280;
const PER_PAGE = 5;

interface Props {
  visible: boolean;
  onClose: () => void;
  anchorRef: React.RefObject<View | null>;
  initialData?: NotificationApiResponse; // ✅ prefetched from layout
  initialLoading?: boolean;
}

export default function NotificationDropdown({
  visible,
  onClose,
  anchorRef,
  initialData,
  initialLoading,
}: Props) {
  const [anchorLayout, setAnchorLayout] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);

  const [notifications, setNotifications] = useState<SystemNotification[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isOffline, setIsOffline] = useState(false);
  const [fetchError, setFetchError] = useState(false);
  const isFetchingMore = useRef(false);
  const hasLoadedInitial = useRef(false);

  const [fetchNotifications, { isFetching }] = useLazyGetNotificationQuery();

  // ✅ Populate from prefetched data immediately — no API call on bell tap
  useEffect(() => {
    if (visible && initialData && !hasLoadedInitial.current) {
      const items = initialData.data.data;
      const meta = initialData.data;
      setNotifications(items);
      setHasMore(1 < meta.last_page);
      setPage(1);
      hasLoadedInitial.current = true;
    }

    if (!visible) {
      hasLoadedInitial.current = false;
    }
  }, [visible, initialData]);

  // ── Fetch next pages ───────────────────────────────────────────────────────
  const loadPage = useCallback(
    async (pageToLoad: number) => {
      if (isFetchingMore.current) return;
      isFetchingMore.current = true;
      setFetchError(false);

      const netState = await NetInfo.fetch();
      if (!netState.isConnected) {
        setIsOffline(true);
        isFetchingMore.current = false;
        return;
      }
      setIsOffline(false);

      try {
        const response = await fetchNotifications({
          per_page: PER_PAGE,
          page: pageToLoad,
        }).unwrap();

        const newItems = response.data.data;
        const meta = response.data;

        setNotifications((prev) =>
          pageToLoad === 1 ? newItems : [...prev, ...newItems],
        );
        setHasMore(pageToLoad < meta.last_page);
      } catch {
        setFetchError(true);
      } finally {
        isFetchingMore.current = false;
      }
    },
    [fetchNotifications],
  );

  const handleLoadMore = () => {
    if (!hasMore || isFetching || isFetchingMore.current) return;
    const nextPage = page + 1;
    setPage(nextPage);
    loadPage(nextPage);
  };

  const measureAnchor = () => {
    anchorRef.current?.measureInWindow((x, y, width, height) => {
      setAnchorLayout({ x, y, width, height });
    });
  };

  const statusBarHeight =
    Platform.OS === "android" ? (StatusBar.currentHeight ?? 0) : 0;

  const top = anchorLayout ? anchorLayout.y + anchorLayout.height + 6 : 70;

  // ── Footer ─────────────────────────────────────────────────────────────────
  const renderFooter = () => {
    if (isFetching && notifications.length > 0) {
      return (
        <ActivityIndicator
          size="small"
          color="#15803d"
          style={{ paddingVertical: 12 }}
        />
      );
    }
    if (!hasMore && notifications.length > 0) {
      return (
        <Text
          style={{
            textAlign: "center",
            fontSize: 11,
            color: "#9ca3af",
            paddingVertical: 12,
          }}
        >
          You're all caught up
        </Text>
      );
    }
    return null;
  };

  // ── Body ───────────────────────────────────────────────────────────────────
  const renderBody = () => {
    if (initialLoading && notifications.length === 0) {
      return <NotificationSkeleton />;
    }

    if (isOffline) {
      return (
        <View style={{ paddingVertical: 28, alignItems: "center", gap: 8 }}>
          <Ionicons name="wifi-outline" size={28} color="#d1d5db" />
          <Text style={{ fontSize: 12, color: "#9ca3af" }}>
            No internet connection
          </Text>
          <TouchableOpacity
            onPress={() => loadPage(1)}
            style={{
              marginTop: 4,
              paddingHorizontal: 16,
              paddingVertical: 7,
              backgroundColor: "#f0fdf4",
              borderRadius: 8,
            }}
          >
            <Text style={{ fontSize: 12, color: "#15803d", fontWeight: "600" }}>
              Retry
            </Text>
          </TouchableOpacity>
        </View>
      );
    }

    if (fetchError) {
      return (
        <View style={{ paddingVertical: 28, alignItems: "center", gap: 8 }}>
          <Ionicons name="alert-circle-outline" size={28} color="#fca5a5" />
          <Text style={{ fontSize: 12, color: "#9ca3af" }}>
            Something went wrong
          </Text>
          <TouchableOpacity
            onPress={() => loadPage(page)}
            style={{
              marginTop: 4,
              paddingHorizontal: 16,
              paddingVertical: 7,
              backgroundColor: "#fff1f2",
              borderRadius: 8,
            }}
          >
            <Text style={{ fontSize: 12, color: "#ef4444", fontWeight: "600" }}>
              Retry
            </Text>
          </TouchableOpacity>
        </View>
      );
    }

    if (notifications.length === 0) {
      return (
        <View style={{ paddingVertical: 28, alignItems: "center", gap: 8 }}>
          <Ionicons
            name="notifications-off-outline"
            size={28}
            color="#d1d5db"
          />
          <Text style={{ fontSize: 12, color: "#9ca3af" }}>
            No notifications
          </Text>
        </View>
      );
    }

    return (
      // ✅ FlatList scroll fix — no TouchableWithoutFeedback wrapping the list
      <FlatList
        data={notifications}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => <NotificationItem item={item} />}
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.3}
        ListFooterComponent={renderFooter}
        style={{ maxHeight: 300 }} // ✅ constrain height
        showsVerticalScrollIndicator={false}
        bounces={false}
        nestedScrollEnabled // ✅ Android nested scroll
      />
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      onShow={measureAnchor}
    >
      <View
        style={{
          flex: 1,
        }}
      >
        {/* Backdrop */}
        <Pressable
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0,0,0,0.25)",
          }}
          onPress={onClose}
        />

        {/* Dropdown Panel */}
        <View
          style={{
            position: "absolute",
            top,
            right: 8,
            width: PANEL_WIDTH,
            backgroundColor: "#fff",
            borderRadius: 14,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 6 },
            shadowOpacity: 0.18,
            shadowRadius: 16,
            elevation: 12,
            overflow: "hidden",
          }}
        >
          {/* Header */}
          <View
            style={{
              paddingHorizontal: 14,
              paddingVertical: 10,
              borderBottomWidth: 1,
              borderBottomColor: "#e5e7eb",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Text
              style={{
                fontWeight: "700",
                fontSize: 14,
                color: "#111827",
              }}
            >
              Notifications
            </Text>

            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={18} color="#9ca3af" />
            </TouchableOpacity>
          </View>

          {/* Body */}
          {initialLoading && notifications.length === 0 ? (
            <NotificationSkeleton />
          ) : isOffline ? (
            <View
              style={{
                paddingVertical: 28,
                alignItems: "center",
                gap: 8,
              }}
            >
              <Ionicons name="wifi-outline" size={28} color="#d1d5db" />
              <Text
                style={{
                  fontSize: 12,
                  color: "#9ca3af",
                }}
              >
                No internet connection
              </Text>

              <TouchableOpacity
                onPress={() => loadPage(1)}
                style={{
                  marginTop: 4,
                  paddingHorizontal: 16,
                  paddingVertical: 7,
                  backgroundColor: "#f0fdf4",
                  borderRadius: 8,
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    color: "#15803d",
                    fontWeight: "600",
                  }}
                >
                  Retry
                </Text>
              </TouchableOpacity>
            </View>
          ) : fetchError ? (
            <View
              style={{
                paddingVertical: 28,
                alignItems: "center",
                gap: 8,
              }}
            >
              <Ionicons name="alert-circle-outline" size={28} color="#fca5a5" />

              <Text
                style={{
                  fontSize: 12,
                  color: "#9ca3af",
                }}
              >
                Something went wrong
              </Text>

              <TouchableOpacity
                onPress={() => loadPage(page)}
                style={{
                  marginTop: 4,
                  paddingHorizontal: 16,
                  paddingVertical: 7,
                  backgroundColor: "#fff1f2",
                  borderRadius: 8,
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    color: "#ef4444",
                    fontWeight: "600",
                  }}
                >
                  Retry
                </Text>
              </TouchableOpacity>
            </View>
          ) : notifications.length === 0 ? (
            <View
              style={{
                paddingVertical: 28,
                alignItems: "center",
                gap: 8,
              }}
            >
              <Ionicons
                name="notifications-off-outline"
                size={28}
                color="#d1d5db"
              />
              <Text
                style={{
                  fontSize: 12,
                  color: "#9ca3af",
                }}
              >
                No notifications
              </Text>
            </View>
          ) : (
            <FlatList
              data={notifications}
              keyExtractor={(item) => String(item.id)}
              renderItem={({ item }) => <NotificationItem item={item} />}
              onEndReached={handleLoadMore}
              onEndReachedThreshold={0.3}
              ListFooterComponent={renderFooter}
              style={{
                height: 300,
              }}
              contentContainerStyle={{
                flexGrow: 1,
              }}
              showsVerticalScrollIndicator={false}
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              scrollEnabled
              bounces={false}
            />
          )}

          {/* Footer */}
          <TouchableOpacity
            style={{
              paddingVertical: 11,
              alignItems: "center",
              borderTopWidth: 1,
              borderTopColor: "#e5e7eb",
            }}
            onPress={() => {
              onClose();
              // router.push("/notifications");
            }}
          >
            <Text
              style={{
                fontSize: 12,
                color: "#15803d",
                fontWeight: "600",
              }}
            >
              See all notifications
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
