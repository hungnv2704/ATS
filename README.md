# TalentVision ATS — Hệ thống Tuyển dụng Nội bộ & Career Portal

**TalentVision ATS** là nền tảng quản lý tuyển dụng (Applicant Tracking System) toàn diện cho doanh nghiệp, kết nối liền mạch giữa **Career Site** công khai dành cho ứng viên và **ATS Dashboard** nội bộ dành cho HR/Recruiter, Hiring Manager, Interviewer và Ban lãnh đạo.

---

## 1. Dự án giải quyết vấn đề gì cho doanh nghiệp?

| Nỗi đau thường gặp | Giải pháp trong TalentVision ATS |
| :--- | :--- |
| **Hồ sơ rời rạc qua Email/Excel, dễ thất lạc và trùng lặp** | Tập trung toàn bộ hồ sơ ứng viên về một hệ thống duy nhất, tự động chống trùng theo Email nhưng vẫn lưu lịch sử các lần ứng tuyển trước. |
| **Ứng viên nộp CV xong không biết bao giờ có phản hồi** | Career Site hiển thị minh bạch lộ trình 4 bước kèm thời gian cam kết, cấp mã hồ sơ và cổng `/track` để ứng viên tự tra cứu tiến độ. |
| **Thiếu kiểm soát định biên, ngân sách và quy trình duyệt** | Đề xuất tuyển dụng (Requisition) phải qua phê duyệt đa cấp trước khi mở Job; Offer vượt khung ngân sách tự động kích hoạt luồng duyệt đặc biệt; Kanban chặn kéo-thả nhảy cóc vòng phỏng vấn và bắt buộc chọn lý do từ chối. |
| **Rủi ro rò rỉ dữ liệu cá nhân (PII) & tuân thủ pháp luật** | Ghi nhận Consent điện tử theo Nghị định 13/2023/NĐ-CP, hỗ trợ Opt-out/Unsubscribe, mã hóa AES-256-GCM cho CCCD/tài khoản ngân hàng khi Pre-boarding, phân quyền cô lập theo phòng ban (RBAC) và Audit Log bất biến (append-only). |
| **Chấm điểm phỏng vấn thiếu khách quan, tốn thời gian điều phối** | Kiểm tra trùng lịch phỏng vấn tự động, xuất file lịch `.ics`, gợi ý câu hỏi theo khoảng trống kỹ năng, khóa phiếu đánh giá (Scorecard) sau khi nộp để tránh ảnh hưởng chéo giữa các giám khảo. |

---

## 2. Hình ảnh minh họa tính năng

### Career Site — Cổng thông tin Tuyển dụng & Nộp CV 3 bước
Trang tuyển dụng tối ưu trải nghiệm ứng viên: lộ trình 4 bước rõ ràng, thẻ nộp CV nổi, tìm kiếm & lọc việc làm tức thì, xem chi tiết JD, xác thực OTP, ghi nhận Consent và tra cứu trạng thái hồ sơ.

![Career Site](docs/images/career-site.png)

### ATS Dashboard — Tổng quan Tuyển dụng (Dark & Light Mode)
Bảng điều khiển thời gian thực theo chuẩn Power BI: theo dõi KPI (Ứng viên mới 7 ngày, Đang phỏng vấn, Thời gian tuyển trung bình), biểu đồ xu hướng theo ngày, danh sách việc cần xử lý quá hạn SLA và bảng ứng viên gần đây, hỗ trợ `⌘K` Command Palette.

![Dashboard Overview](docs/images/dashboard-overview.png)

### Pipeline Kanban — Vận hành Phễu Tuyển dụng
Kéo-thả ứng viên qua 7 giai đoạn (`Mới nộp` → `Sàng lọc` → `Phỏng vấn V1/V2` → `Offer` → `Đã tuyển` / `Từ chối`), hiển thị điểm AI Match Score, cảnh báo SLA, ngăn kéo xem nhanh CV và kiểm soát quy trình chặt chẽ.

![Kanban Pipeline](docs/images/dashboard-kanban.png)

---

## 3. Kiến trúc Monorepo & Công nghệ

```text
.
├─ apps/
│  ├─ api/           # Backend Fastify + TypeScript + Prisma (SQLite) — http://localhost:4000
│  ├─ career-site/   # Career Portal Next.js 15 (App Router) + Tailwind — http://localhost:3000
│  └─ dashboard/     # ATS Dashboard React 19 + Vite + Tailwind + Recharts — http://localhost:5173
├─ packages/
│  └─ types/         # Zod schemas, RBAC & Kanban transition rules dùng chung (@talentvision/types)
├─ docs/images/      # Ảnh minh họa tính năng cho README
└─ tests/
   └─ e2e-verify.mjs # Bộ kiểm thử End-to-End tự động
```

### Biến môi trường
Các tệp mẫu đã được cấu hình sẵn trong repo (không commit file `.env` thật):
- `apps/api/.env.example`: `DATABASE_URL`, `PORT`, `JWT_SECRET`, `ENCRYPTION_KEY`
- `apps/career-site/.env.example`: `NEXT_PUBLIC_API_URL` (mặc định `/api` qua Next.js rewrites)
- `apps/dashboard/.env.example`: `VITE_API_URL` (mặc định `/api` qua Vite proxy)

---

## 4. Hướng dẫn cài đặt & chạy Local (Windows PowerShell)

> **Lưu ý trên Windows:** PowerShell mặc định chặn `npm.ps1`, hãy dùng `npm.cmd` và `npx.cmd`.

### Bước 1: Tạo file `.env` & Cài đặt dependencies
```powershell
Copy-Item apps/api/.env.example apps/api/.env
npm.cmd install
```

### Bước 2: Khởi tạo & Seed dữ liệu mẫu (SQLite)
```powershell
npm.cmd --workspace=apps/api run db:push
npm.cmd --workspace=apps/api run db:seed
```

### Bước 3: Khởi động 3 dịch vụ (mở 3 terminal)
```powershell
# Terminal 1 — Backend API (port 4000)
npm.cmd --workspace=apps/api run dev

# Terminal 2 — Career Site (port 3000)
npm.cmd --workspace=apps/career-site run dev

# Terminal 3 — ATS Dashboard (port 5173)
npm.cmd --workspace=apps/dashboard run dev
```

### Kiểm tra Typecheck, Build & End-to-End
```powershell
npm.cmd run typecheck
npm.cmd run build

# Khi cả 3 server đang chạy:
node tests/e2e-verify.mjs
```

---

## 5. Tài khoản Demo (Mật khẩu chung: `Password123!`)

| Email | Vai trò (`Role`) | Phạm vi quyền |
| :--- | :--- | :--- |
| `admin@talentvision.vn` | `ADMIN` | Toàn quyền cấu hình hệ thống, RBAC, Audit Log, giải mã PII, Reset dữ liệu mẫu |
| `recruiter@talentvision.vn` | `RECRUITER` | Quản lý Job & JD, Kanban, lịch phỏng vấn, Offer, Pre-boarding, Talent Pool, CMS |
| `hm.tech@talentvision.vn` | `HIRING_MANAGER` | Đề xuất, Kanban, báo cáo thuộc phòng **Kỹ thuật** |
| `hm.biz@talentvision.vn` | `HIRING_MANAGER` | Đề xuất, Kanban, báo cáo thuộc phòng **Kinh doanh** |
| `interviewer@talentvision.vn` | `INTERVIEWER` | Xem lịch phỏng vấn được phân công, câu hỏi gợi ý & nộp Scorecard |
| `leader@talentvision.vn` | `LEADERSHIP` | Phê duyệt Requisition/Offer (kể cả vượt khung lương), xem báo cáo toàn công ty |

## 6. Liên kết nhanh khi chạy Local
- **Career Site:** `http://localhost:3000/`
- **Tra cứu hồ sơ ứng viên:** `http://localhost:3000/track` (Mã mẫu: `APP-2026-0001`)
- **Phản hồi Offer:** `http://localhost:3000/offer/offer-demo-token-001`
- **Cổng Pre-boarding:** `http://localhost:3000/preboarding/preboard-demo-token-001`
- **ATS Dashboard:** `http://localhost:5173/`
