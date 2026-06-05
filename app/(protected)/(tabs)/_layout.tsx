import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { useRef, useState } from "react";
import { Animated, Image, Text, TouchableOpacity, View } from "react-native";
import AppDrawer from "../../../components/appDrawer";
import NotificationDropdown from "../../../components/notifications/NotificationDropdown";
import { useGetNotificationQuery } from "../../../redux/slices/notification";

const PER_PAGE = 5;

export default function TabsLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const menuScale = useRef(new Animated.Value(1)).current;
  const bellRef = useRef<View>(null);

  // ✅ Fetch on mount — no bell tap needed
  const {
    data: initialData,
    isLoading: initialLoading,
    refetch,
  } = useGetNotificationQuery({
    per_page: PER_PAGE,
    page: 1,
  });

  const unreadCount = initialData?.data?.total_unread ?? 0;

  const handleMenuPress = () => {
    Animated.sequence([
      Animated.spring(menuScale, {
        toValue: 0.82,
        useNativeDriver: true,
        tension: 200,
        friction: 5,
      }),
      Animated.spring(menuScale, {
        toValue: 1,
        useNativeDriver: true,
        tension: 200,
        friction: 5,
      }),
    ]).start();
    setDrawerOpen(true);
  };

  return (
    <>
      <AppDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} />
      <NotificationDropdown
        visible={notifOpen}
        onClose={() => setNotifOpen(false)}
        anchorRef={bellRef}
        initialData={initialData} // ✅ pass prefetched data
        initialLoading={initialLoading}
      />

      <Tabs
        screenOptions={{
          headerLeft: () => (
            <Animated.View style={{ transform: [{ scale: menuScale }] }}>
              <TouchableOpacity
                onPress={handleMenuPress}
                style={{ marginLeft: 16 }}
                activeOpacity={0.7}
              >
                <Ionicons name="menu" size={28} color="#15803d" />
              </TouchableOpacity>
            </Animated.View>
          ),

          headerTitle: () => (
            <Image
              source={require("../../../assets/images/stalwart_logo.png")}
              style={{ width: 120, height: 40 }}
              resizeMode="contain"
            />
          ),

          headerTitleAlign: "center",

          headerRight: () => (
            <View ref={bellRef} collapsable={false} style={{ marginRight: 16 }}>
              <TouchableOpacity
                onPress={() => setNotifOpen(true)}
                activeOpacity={0.7}
              >
                <View style={{ width: 28, height: 28 }}>
                  <Ionicons
                    name="notifications-outline"
                    size={24}
                    color="#15803d"
                  />
                  {unreadCount > 0 && (
                    <View
                      style={{
                        position: "absolute",
                        top: -4,
                        right: -6,
                        backgroundColor: "#ef4444",
                        borderRadius: 10,
                        minWidth: 16,
                        height: 16,
                        paddingHorizontal: 3,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 9,
                          color: "#fff",
                          fontWeight: "700",
                        }}
                      >
                        {unreadCount > 99 ? "99+" : unreadCount}
                      </Text>
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            </View>
          ),

          tabBarActiveTintColor: "#15803d",
          tabBarInactiveTintColor: "#9CA3AF",
          // tabBarStyle: { height: 65, paddingBottom: 8, paddingTop: 8 },
          headerShadowVisible: false,
          tabBarShowLabel: false,
          tabBarStyle: { display: "none" },
        }}
      ></Tabs>
    </>
  );
}
