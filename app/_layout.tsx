import { Slot } from "expo-router";
import Toast from "react-native-toast-message";
import { Provider } from "react-redux";

import { AuthProvider } from "../context/AuthContext";
import { store } from "../redux/slices/store";
import { ThemeProvider } from "../theme/themeProvider";

export default function RootLayout() {
  return (
    <Provider store={store}>
      <ThemeProvider>
        <AuthProvider>
          <Slot />
          <Toast />
        </AuthProvider>
      </ThemeProvider>
    </Provider>
  );
}
