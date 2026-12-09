// Biểu tượng riêng của RMMS: khung robot tự hành + chữ thập y tế + chấm tín hiệu trực tiếp
export function BrandLogo({ size = 38, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 44"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="rmms-bg" x1="2" y1="2" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#074B52" />
          <stop offset="55%" stopColor="#0B6E73" />
          <stop offset="100%" stopColor="#14A39A" />
        </linearGradient>
        <linearGradient id="rmms-visor" x1="10" y1="13" x2="34" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
          <stop offset="100%" stopColor="#D7F5F2" stopOpacity="0.92" />
        </linearGradient>
      </defs>
      {/* Nền squircle y tế */}
      <rect x="2" y="2" width="40" height="40" rx="11" fill="url(#rmms-bg)" />
      <rect x="2.75" y="2.75" width="38.5" height="38.5" rx="10.25" stroke="#FFFFFF" strokeOpacity="0.18" strokeWidth="1.5" />
      {/* Ăng-ten tín hiệu */}
      <path d="M22 7.5V11.5" stroke="#A7F3EC" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="22" cy="7" r="2.2" fill="#6EE7DF" />
      {/* Thân robot bo tròn */}
      <rect x="9.5" y="12.5" width="25" height="19" rx="6.5" fill="url(#rmms-visor)" />
      {/* Đường mạch dẫn hướng 2 bên */}
      <rect x="6.2" y="18.5" width="2.6" height="7" rx="1.3" fill="#99ECE4" />
      <rect x="35.2" y="18.5" width="2.6" height="7" rx="1.3" fill="#99ECE4" />
      {/* Chữ thập y tế tích hợp giữa mặt robot */}
      <path d="M22 16.5V27.5M16.5 22H27.5" stroke="#0B6E73" strokeWidth="3.4" strokeLinecap="round" />
      {/* Bánh xe di chuyển */}
      <rect x="13" y="33.8" width="6.5" height="2.8" rx="1.4" fill="#A7F3EC" />
      <rect x="24.5" y="33.8" width="6.5" height="2.8" rx="1.4" fill="#A7F3EC" />
      {/* Chấm trạng thái live */}
      <circle cx="35.5" cy="9.5" r="3" fill="#34D399" stroke="#084E54" strokeWidth="1.5" />
    </svg>
  )
}
