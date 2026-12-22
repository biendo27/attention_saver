import type { Language } from '../core/contracts'
import './filter-notice.css'

export function FilterNotice({ language }: { language: Language }) {
  return (
    <p id="af-notice">
      {language === 'vi'
        ? 'Khi bạn bật bộ lọc, Attention xử lý địa chỉ, cấu trúc trang và lượt xem bảng tin trên thiết bị. Người nhìn màn hình có thể thấy mục tiêu, trích dẫn, thời gian tập trung và số lượt xem. Trên Facebook, Attention theo dõi video để áp dụng thời gian chờ 3 phút. Tắt bộ lọc để thu hồi quyền.'
        : 'Turning on a site lets Attention check its URL, layout and feed visits on your device. Anyone viewing the page may see your goal, quotes, focus time and visit count. On Facebook, Attention checks video activity for a 3-minute wait. Turn a site off to revoke access.'}{' '}
      <a href="https://biendo27.github.io/attention_saver/" target="_blank" rel="noreferrer">
        {language === 'vi' ? 'Chính sách quyền riêng tư' : 'Privacy policy'}
      </a>
    </p>
  )
}
