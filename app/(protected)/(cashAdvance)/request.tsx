import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";

export default function Request() {
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const loadUser = async () => {
      const storedUser = await AsyncStorage.getItem("user");

      if (storedUser) {
        setUser(JSON.parse(storedUser));
      }
    };

    loadUser();
  }, []);

  if (!user) {
    return (
      <View>
        <Text>Loading user...</Text>
      </View>
    );
  }

  return (
    <View style={{ padding: 20 }}>
      <Text>Request Cash Advance Screen</Text>
    </View>
  );
}
