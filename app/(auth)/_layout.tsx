import { Redirect, Slot } from "expo-router";
import { useAuth } from "../../context/AuthContext";

export default function AuthLayout() {
  const { token, isLoading } = useAuth();

  // Wait for token check before deciding
  if (isLoading) return null;

  // Already logged in → go to app
  if (token) {
    return <Redirect href="/(protected)/(tabs)/home" />;
  }

  return <Slot />;
}
