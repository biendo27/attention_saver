import type { Labels } from '../core/contracts'

export const messages = {
  help: {
    en: 'Turn on a site to grant access. Expand its name to choose what to hide.',
    vi: 'Bật một trang để cấp quyền truy cập. Mở tên trang để chọn nội dung cần ẩn.',
  },
  hide: { en: 'Hide on this site', vi: 'Ẩn trên trang này' },
  theme: { en: 'Card theme', vi: 'Giao diện thẻ' },
  system: { en: 'System', vi: 'Theo hệ thống' },
  light: { en: 'Light', vi: 'Sáng' },
  dark: { en: 'Dark', vi: 'Tối' },
  snooze: { en: 'Hold to snooze', vi: 'Nhấn giữ để tạm dừng' },
  minute: { en: 'min', vi: 'phút' },
  duration: { en: 'Snooze duration', vi: 'Thời gian tạm dừng' },
  until: { en: 'Paused until', vi: 'Tạm dừng đến' },
  resume: { en: 'Resume now', vi: 'Tiếp tục lọc' },
  video: { en: 'Pausing filters keeps the video lock on.', vi: 'Tạm dừng bộ lọc vẫn giữ khóa video.' },
  error: {
    en: 'Change failed. Check site access and try again.',
    vi: 'Không lưu được. Kiểm tra quyền truy cập rồi thử lại.',
  },
  quotes: { en: 'Daily quotes', vi: 'Trích dẫn mỗi ngày' },
  originals: { en: 'Built-in collection', vi: 'Bộ có sẵn' },
  newList: { en: 'New list', vi: 'Danh sách mới' },
  name: { en: 'List name', vi: 'Tên danh sách' },
  quote: { en: 'Quote', vi: 'Trích dẫn' },
  author: { en: 'Author (optional)', vi: 'Tác giả (không bắt buộc)' },
  save: { en: 'Save list', vi: 'Lưu danh sách' },
  remove: { en: 'Remove', vi: 'Xóa' },
  cancel: { en: 'Cancel', vi: 'Hủy' },
  confirm: { en: 'Delete this list?', vi: 'Xóa danh sách này?' },
  edit: { en: 'Edit', vi: 'Sửa' },
  append: { en: 'Add quote', vi: 'Thêm trích dẫn' },
  csv: { en: 'Import CSV', vi: 'Nhập CSV' },
  format: {
    en: 'CSV columns are text and author. Imported rows are added to this list.',
    vi: 'CSV có hai cột text và author. Các dòng đã nhập sẽ được thêm vào danh sách này.',
  },
  invalid: {
    en: 'Check the CSV format and limits of 500 characters per quote and 120 per author.',
    vi: 'Kiểm tra định dạng CSV và giới hạn 500 ký tự cho trích dẫn, 120 ký tự cho tác giả.',
  },
  limit: {
    en: 'Up to 50 lists and 2,000 quotes in total.',
    vi: 'Tối đa 50 danh sách và tổng cộng 2.000 trích dẫn.',
  },
  export: { en: 'Export CSV', vi: 'Xuất CSV' },
} satisfies Record<string, Labels>
