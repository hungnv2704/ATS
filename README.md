# TalentVision ATS — Hệ thống Tuyển dụng Nội bộ

**TalentVision ATS** là nền tảng quản lý tuyển dụng toàn diện dành cho doanh nghiệp, giúp kết nối mượt mà từ lúc ứng viên xem tin tuyển dụng, nộp hồ sơ, phỏng vấn, nhận thư mời làm việc cho đến ngày đầu tiên đi làm.

Hệ thống được thiết kế cho mọi thành viên tham gia tuyển dụng đều dễ dàng sử dụng: **Ứng viên**, **Chuyên viên tuyển dụng (HR)**, **Trưởng bộ phận**, **Người phỏng vấn** và **Ban lãnh đạo**.

---

## 1. Hệ thống giải quyết những vấn đề gì?

- **Chấm dứt cảnh quản lý CV rời rạc qua Email và Excel:** Toàn bộ hồ sơ ứng viên từ các kênh đều tập trung về một nơi, tự động nhận diện hồ sơ nộp lại để không bị trùng lặp mà vẫn giữ nguyên lịch sử ứng tuyển trước đó.
- **Giúp ứng viên an tâm vì luôn biết mình đang ở đâu:** Trang tuyển dụng công khai lộ trình 4 bước kèm thời gian phản hồi dự kiến. Sau khi nộp CV, ứng viên nhận ngay mã hồ sơ để tự tra cứu tiến độ bất kỳ lúc nào.
- **Kiểm soát chặt ngân sách và quy trình duyệt:** Đề xuất tuyển dụng phải được phê duyệt trước khi mở vị trí; thư mời nhận việc (Offer) vượt khung ngân sách sẽ tự động cảnh báo để trình cấp cao duyệt; bảng theo dõi ứng viên ngăn kéo-thả nhảy cóc vòng phỏng vấn và yêu cầu chọn lý do từ chối rõ ràng.
- **Đánh giá phỏng vấn khách quan, tiết kiệm thời gian:** Tự động kiểm tra trùng lịch khi đặt hẹn, gợi ý bộ câu hỏi phỏng vấn theo kỹ năng còn thiếu của ứng viên và khóa phiếu điểm sau khi nộp để các giám khảo không bị ảnh hưởng lẫn nhau.
- **Bảo vệ thông tin cá nhân ứng viên:** Có bước xác nhận đồng ý xử lý dữ liệu trước khi nộp CV, hỗ trợ ứng viên hủy nhận tin bất cứ lúc nào, và bảo mật giấy tờ nhạy cảm (CCCD, tài khoản ngân hàng) khi chuẩn bị nhận việc.

---

## 2. Giao diện thực tế

### Cổng tuyển dụng dành cho ứng viên (Career Site)
Ứng viên xem rõ lộ trình 4 bước, lọc tìm việc làm theo phòng ban/địa điểm/hình thức làm việc, nộp CV trong 3 bước gọn nhẹ và tra cứu trạng thái hồ sơ trực tuyến.

![Career Site](docs/images/career-site.png)

### Bảng điều khiển Tổng quan (Dashboard)
Giúp bộ phận nhân sự và lãnh đạo nắm bắt tức thì tình hình tuyển dụng: số lượng ứng viên mới, số người đang phỏng vấn, thời gian tuyển trung bình, biểu đồ xu hướng theo ngày và danh sách các việc cần xử lý gấp. Giao diện mặc định ở chế độ sáng (Light Mode) và có nút chuyển sang chế độ tối khi làm việc buổi tối.

![Dashboard Overview](docs/images/dashboard-overview.png)

### Bảng quy trình ứng viên (Kanban)
Theo dõi trực quan từng ứng viên đi qua 7 bước (`Mới nộp` → `Sàng lọc` → `Phỏng vấn V1/V2` → `Offer` → `Đã tuyển` / `Từ chối`), kèm điểm mức độ phù hợp, cảnh báo hồ sơ chờ lâu và khung xem nhanh CV.

![Kanban Pipeline](docs/images/dashboard-kanban.png)

---

## 3. Các phân hệ (Module) chính

1. **Cổng thông tin Tuyển dụng (Career Site):** Đăng tải tin tuyển dụng, giới thiệu văn hóa công ty, hỏi đáp, nộp CV nhanh, tạo đường dẫn giới thiệu nội bộ cho nhân viên (Referral) và cổng tra cứu tiến độ cho ứng viên.
2. **Đề xuất & Quản lý Vị trí Tuyển dụng:** Trưởng bộ phận tạo đề xuất tuyển mới kèm định biên và khung lương; Ban lãnh đạo duyệt trực tuyến; HR soạn thảo mô tả công việc và phân tích tiêu chí đánh giá ứng viên.
3. **Vận hành Phễu Ứng viên (Kanban):** Kéo-thả chuyển vòng tuyển dụng, tóm tắt điểm mạnh/điểm yếu của ứng viên, thao tác hàng loạt và ghi nhận lý do từ chối chuẩn hóa.
4. **Đặt lịch Phỏng vấn & Phiếu đánh giá (Scorecard):** Chọn khung giờ rảnh của hội đồng, cảnh báo trùng lịch, gửi thư mời lịch họp và chấm điểm theo tiêu chí chuẩn hóa.
5. **Quản lý Offer & Hội nhập (Pre-boarding):** Soạn thư mời nhận việc theo mẫu, kiểm soát khung lương, gửi đường dẫn bảo mật để ứng viên xác nhận nhận việc, nộp giấy tờ cá nhân và theo dõi danh sách chuẩn bị cho ngày đầu đi làm.
6. **Kho ứng viên tiềm năng (Talent Pool):** Lưu trữ và gắn nhãn các ứng viên phù hợp cho những đợt tuyển sau, gợi ý ứng viên cũ khi mở vị trí mới và gửi chiến dịch chăm sóc đúng đối tượng đã đồng ý nhận tin.
7. **Báo cáo & Phân tích Tuyển dụng:** Thống kê tỷ lệ chuyển đổi qua từng vòng, hiệu quả từng kênh tuyển dụng, tỷ lệ chấp nhận Offer và xuất báo cáo phục vụ họp giao ban.

---

## 4. Ai sử dụng hệ thống này?

- **Ứng viên:** Tìm việc, nộp hồ sơ, theo dõi kết quả, phản hồi Offer và nộp giấy tờ nhận việc.
- **Chuyên viên tuyển dụng (HR / Recruiter):** Điều phối toàn bộ quy trình từ đăng tin, lọc hồ sơ, đặt lịch, gửi Offer đến chuẩn bị hội nhập.
- **Trưởng bộ phận (Hiring Manager):** Gửi đề xuất tuyển dụng, xem hồ sơ thuộc phòng ban mình và tham gia đánh giá chuyên môn.
- **Người phỏng vấn (Interviewer):** Xem lịch hẹn, tham khảo câu hỏi gợi ý và chấm điểm độc lập.
- **Ban lãnh đạo & C&B:** Phê duyệt đề xuất nhân sự, duyệt các Offer đặc biệt và theo dõi bức tranh tuyển dụng toàn công ty.
