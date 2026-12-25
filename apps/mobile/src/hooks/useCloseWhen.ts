import { useNavigation } from 'expo-router';
import { useEffect } from 'react';
import { Alert } from 'react-native';

/**
 * Closes the screen once `shouldClose`, with `message` as an alert when given. A screen that is
 * already leaving isn't focused anymore and says nothing; one whose reason came while another
 * screen was on top of it closes when it is back in focus. `close` is how it closes
 * (`navigation.goBack()` unless given: a draft passes its guard's `leave`, which goes without asking).
 */
export default function useCloseWhen(shouldClose: boolean, message?: string, close?: () => void): void {
  const navigation = useNavigation();

  useEffect(() => {
    if (!shouldClose) return;
    function closeIfFocused() {
      if (!navigation.isFocused()) return;
      if (message) Alert.alert(message);
      if (close) close();
      else navigation.goBack();
    }
    closeIfFocused();
    return navigation.addListener('focus', closeIfFocused);
  }, [shouldClose]);
}
