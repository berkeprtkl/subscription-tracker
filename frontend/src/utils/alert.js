import { Alert, Platform } from 'react-native';

/**
 * Web ve Mobil uyumlu Alert fonksiyonu.
 * React Native for Web ortamında Alert.alert buton callback'lerini çalıştırmadığı için
 * Web'de window.confirm / window.alert kullanarak sorunsuz çalışmasını sağlar.
 */
export function showAlert(title, message, buttons) {
  if (Platform.OS === 'web') {
    if (!buttons || buttons.length === 0) {
      window.alert(`${title ? title + '\n\n' : ''}${message || ''}`);
      return;
    }

    if (buttons.length === 1) {
      window.alert(`${title ? title + '\n\n' : ''}${message || ''}`);
      buttons[0]?.onPress?.();
      return;
    }

    // 2 veya daha fazla buton (örn: İptal / Çıkış Yap veya İptal / Sil)
    const isConfirmed = window.confirm(`${title ? title + '\n\n' : ''}${message || ''}`);
    if (isConfirmed) {
      const confirmBtn =
        buttons.find(
          (b) =>
            b.style === 'destructive' ||
            (b.style !== 'cancel' && b.text !== 'İptal' && b.text !== 'Cancel')
        ) || buttons[buttons.length - 1];
      confirmBtn?.onPress?.();
    } else {
      const cancelBtn = buttons.find(
        (b) => b.style === 'cancel' || b.text === 'İptal' || b.text === 'Cancel'
      );
      cancelBtn?.onPress?.();
    }
  } else {
    Alert.alert(title, message, buttons);
  }
}

export default showAlert;
