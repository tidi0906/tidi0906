const MAX_RAW_FILE_BYTES = 15 * 1024 * 1024;
const TARGET_MAX_DATA_URL_LENGTH = 180 * 1024;

export async function readAndCompressImageFile(
  file: File,
  maxWidth = 960,
  initialQuality = 0.8
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Vui lòng chọn file ảnh hợp lệ.');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('Ảnh quá lớn (tối đa 15 MB).');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc file ảnh.'));
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Dữ liệu ảnh không hợp lệ.'));
        return;
      }

      const img = new Image();
      img.onerror = () => resolve(result);
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);

        let quality = initialQuality;
        let compressed = canvas.toDataURL('image/jpeg', quality);
        while (compressed.length > TARGET_MAX_DATA_URL_LENGTH && quality > 0.45) {
          quality = Number((quality - 0.1).toFixed(2));
          compressed = canvas.toDataURL('image/jpeg', quality);
        }
        resolve(compressed.length < result.length ? compressed : result);
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}
