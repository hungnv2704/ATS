# Design: Career Site, hướng C "Hành trình"

Mục tiêu của trang: **ứng viên biết rõ quy trình, nộp CV trong dưới 3 phút, và theo dõi được hồ sơ của mình.**

- **Đối tượng:** ứng viên IT, business, marketing 22-35 tuổi, phần lớn vào bằng điện thoại.
- **Ngôn ngữ:** tiếng Việt là chính, có nút chuyển EN.
- **Placeholder:** `[Tên công ty]`, logo, ảnh nhân viên, danh sách vị trí và phúc lợi thay khi có dữ liệu thật.
- **Mẫu xem trước:** artboard "C. Hành trình" trên canvas thiết kế đã gửi.

---

## 1. Ý tưởng chủ đạo

**"Quy trình rõ ràng, từ ngày bạn nộp CV."**
Hero kể ngay 4 bước tuyển dụng kèm thời gian dự kiến, vì điều ứng viên lo nhất là nộp xong không biết bao giờ có phản hồi. Ngay dưới hero, **thẻ nộp CV nổi đè lên ranh giới** giữa vùng indigo và vùng trắng: đây là điểm nhớ duy nhất của trang. Phần còn lại giữ yên tĩnh.

---

## 2. Design tokens

### Màu

| Tên | Hex | Dùng cho |
|---|---|---|
| Indigo | `#2A1E8F` | Nền hero, nút chính, link |
| Mực | `#14123A` | Chữ chính, footer, khối CTA cuối |
| Xanh điện | `#4F7CFF` | Đường kẻ bước quy trình, viền ô thả CV, trạng thái đang chọn |
| Oải hương | `#E9E6FF` | Nền thẻ việc làm, ô thả CV |
| Tím xám | `#524F7D` | Chữ phụ |
| Trắng | `#FFFFFF` | Nền trang, chữ trên indigo |
| Tím nhạt | `#DCD8FF` | Chữ phụ trên nền indigo |

Quy tắc: không dùng gradient trang trí; xanh điện chỉ xuất hiện ở đường kẻ và viền tương tác. Chữ trên indigo luôn là trắng hoặc tím nhạt, kiểm tra tương tác AA.

### Chữ

- **Be Vietnam Pro** (Google Fonts), thiết kế cho tiếng Việt nên dấu không bị lệch. Một họ duy nhất, phân cấp bằng độ đậm.
- Fallback: `system-ui, -apple-system, "Segoe UI", sans-serif`.

| Vai trò | Desktop / mobile | Độ đậm | Line-height |
|---|---|---|---|
| Hero | 60 / 36 px | 800 | 1.06 |
| Tiêu đề section | 34 / 26 px | 700 | 1.15 |
| Tiêu đề thẻ | 20 px | 600 | 1.3 |
| Thân bài | 16-18 px | 400 | 1.6 |
| Chú thích | 14 px | 400 | 1.5 |

Dòng tối đa 70 ký tự. Viết hoa câu (sentence case), không dùng ALL CAPS.

### Hình khối và khoảng cách

- Lưới 8 px. Section cách nhau 80 px desktop, 48 px mobile.
- Bo góc theo thứ bậc: nút viên thuốc (999px), thẻ nộp CV nổi 24 px, thẻ việc làm 20 px, ô thả CV 16 px, ô nhập 12 px.
- Không đổ bóng. Phân tách bằng khác màu nền hoặc viền 1 px `#D9D5F5`.

---

## 3. Bố cục tổng

```
┌────────────────────────────────────────────────────┐
│ [Logo]          Việc làm  Văn hóa  Hỏi đáp  [Nộp CV]│ header (trên nền indigo)
│ NỀN INDIGO                                          │
│ Quy trình tuyển dụng rõ ràng,                       │
│ từ ngày bạn nộp CV.                                 │
│ Bạn biết mình đang ở bước nào...                    │
│ ─────────  ─────────  ─────────  ─────────          │
│ 1 Nộp hồ sơ 2 Phỏng vấn 3 Bài ĐG   4 Kết quả       │
│ (3 phút)    (5 ngày)    (chuyên môn)(3 ngày)        │
│        ┌───────────────────────────────┐            │
├────────┤ THẺ NỔI đè ranh giới          ├────────────┤
│        │ Bắt đầu bằng CV   │ Thả CV    │            │
│        │ của bạn           │ [Nộp CV]  │            │
│        └───────────────────────────────┘            │
│ Vị trí đang mở  [tìm kiếm] [Phòng ban] [Hình thức]  │
│ ┌────────┐ ┌────────┐ ┌────────┐                    │
│ │ Thẻ việc│ │ Thẻ việc│ │ Thẻ việc│                  │
│ └────────┘ └────────┘ └────────┘                    │
│ Làm việc ở [Tên công ty] (ảnh thật + lời nhân viên) │
│ Câu hỏi thường gặp (accordion)                      │
│ NỀN MỰC: Chưa thấy vị trí hợp? Nộp CV mở            │
└────────────────────────────────────────────────────┘
```

Căn lề: nội dung **căn trái**, rộng tối đa 1160 px. Chỉ khối CTA cuối căn giữa.

---

## 4. Các section

### 4.1 Header
- Nằm trên nền indigo, chữ trắng. Menu: Việc làm, Văn hóa, Hỏi đáp; nút **Nộp CV** (trắng, chữ indigo, viên thuốc).
- Khi cuộn, header chuyển thành nền trắng có viền dưới và vẫn cố định.
- Mobile: menu thu vào nút bấm; nút Nộp CV luôn hiện.

### 4.2 Hero (nền indigo)
- Tiêu đề: **"Quy trình tuyển dụng rõ ràng, từ ngày bạn nộp CV."**
- Dòng phụ: "Bạn biết mình đang ở bước nào và bao lâu nữa sẽ có phản hồi."
- Bốn bước nằm ngang, mỗi bước có đường kẻ xanh điện phía trên, tên bước và thời gian dự kiến. Mobile: xếp dọc.
- Không ảnh nền, không animation lặp.

### 4.3 Thẻ nộp CV nổi (điểm nhớ)
- Nền trắng, viền 1 px, bo 24 px, nổi lên đè khoảng 100 px vào vùng hero.
- Chia hai cột: bên trái tiêu đề "Bắt đầu bằng CV của bạn" và một câu về dữ liệu; bên phải ô thả CV và nút **Nộp CV** (indigo, viên thuốc).
- Mobile: ô thả CV thành nút "Chọn CV" lớn vì ít người kéo thả trên điện thoại.

### 4.4 Danh sách việc làm
- Thanh tìm kiếm và bộ lọc: phòng ban, hình thức (onsite, hybrid, remote), địa điểm. Lọc tức thì, hiện số kết quả.
- Thẻ việc: tên vị trí, địa điểm, hình thức, link **Xem chi tiết**.
- Bấm thẻ mở ngăn chi tiết bên phải (mobile: toàn màn hình) gồm mô tả, yêu cầu, quyền lợi và nút **Ứng tuyển vị trí này**.
- Trạng thái rỗng: "Chưa có vị trí khớp bộ lọc. Nộp CV mở để chúng tôi liên hệ khi có việc phù hợp."

### 4.5 Văn hóa
- Lưới 3 cột: ảnh thật của nhân viên, một câu trích tối đa 2 dòng, tên và vị trí. Không dùng ảnh stock.
- Dải phúc lợi dạng danh sách gọn, mỗi mục một dòng.

### 4.6 Hỏi đáp
Accordion, mở được nhiều mục cùng lúc: bao lâu có phản hồi, có nhận fresher không, có làm remote không, nộp nhiều vị trí được không, dữ liệu CV được lưu thế nào.

### 4.7 CTA cuối (nền mực)
- "Chưa thấy vị trí hợp với bạn?" kèm nút **Nộp CV mở**.
- Ô đăng ký email nhận thông báo việc mới theo phòng ban.

---

## 5. Luồng nộp CV

Một hộp thoại 3 bước dùng chung cho thẻ nổi, thẻ việc và CTA cuối.

| Bước | Nội dung | Ghi chú |
|---|---|---|
| 1. CV | Thả hoặc chọn file | PDF hoặc DOCX, tối đa 5 MB; hiện tên file và dung lượng |
| 2. Thông tin | Họ tên, email, số điện thoại, LinkedIn (không bắt buộc) | Tự điền từ CV nếu đọc được, cho sửa |
| 3. Xác nhận | Tóm tắt, đồng ý xử lý dữ liệu, nút **Gửi hồ sơ** | Hiện vị trí đang nộp hoặc "Hồ sơ mở" |

Sau khi gửi: màn hình "Đã nhận hồ sơ" có mã hồ sơ, email xác nhận, các bước tiếp theo và link **Theo dõi trạng thái**.

### Theo dõi trạng thái (cải tiến thêm)
Hero đã hứa quy trình rõ ràng, nên trang có phần theo dõi để giữ lời hứa đó: ứng viên nhập email và mã hồ sơ, thấy ngay đang ở bước nào trong 4 bước (Nộp hồ sơ, Phỏng vấn sơ bộ, Bài đánh giá, Kết quả), cùng ngày dự kiến có phản hồi. Giao diện dùng lại chính dải 4 bước ở hero.

### Lỗi và trường hợp đặc biệt
- Sai định dạng: "File này không phải PDF hoặc DOCX. Hãy lưu CV dưới một trong hai định dạng rồi chọn lại."
- File quá lớn: "File nặng 7,2 MB, vượt giới hạn 5 MB. Hãy nén file rồi thử lại."
- Mất mạng khi gửi: giữ nguyên dữ liệu đã nhập, hiện nút "Thử gửi lại".
- Trùng hồ sơ: "Bạn đã nộp vị trí này ngày 18/11. Bạn có muốn cập nhật CV?"

---

## 6. Giọng chữ

- Gọi ứng viên là "bạn", xưng "chúng tôi".
- Động từ rõ ràng, câu ngắn, tránh sáo rỗng ("đội ngũ năng động", "môi trường chuyên nghiệp").
- Nút nói đúng việc sẽ xảy ra: **Nộp CV**, **Gửi hồ sơ**, **Theo dõi trạng thái**. Một hành động giữ một tên xuyên suốt luồng.
- Lỗi nói rõ chuyện gì sai và cách sửa, không xin lỗi dài dòng.

---

## 7. Chuyển động

- Một khoảnh khắc chủ động: thẻ nộp CV trượt lên nhẹ khi tải trang.
- Còn lại là phản hồi theo thao tác: kéo file (viền ô thả sáng lên), mở ngăn chi tiết, mở accordion, chuyển bước trong hộp thoại.
- Tôn trọng `prefers-reduced-motion`: tắt mọi chuyển động.

---

## 8. Responsive

| Điểm ngắt | Thay đổi |
|---|---|
| ≥ 1024 px | Lưới 3 cột, ngăn chi tiết việc làm bên phải |
| 640-1023 px | Lưới 2 cột; thẻ nộp CV vẫn hai cột |
| < 640 px | 1 cột; 4 bước xếp dọc; thẻ nộp CV một cột; thanh **Nộp CV** cố định ở đáy màn hình |

---

## 9. Khả năng truy cập

- Tương phản chữ/nền đạt WCAG AA, kiểm tra riêng chữ tím nhạt trên indigo.
- Khung focus rõ: viền 3 px xanh điện trên nền trắng, trắng trên nền indigo.
- Toàn bộ luồng nộp CV dùng được bằng bàn phím; ô thả CV cũng là nút mở hộp chọn file.
- Nhãn ô nhập luôn hiện, không dùng placeholder thay nhãn.
- Vùng chạm tối thiểu 44 × 44 px.

---

## 10. Thay đổi so với mẫu xem trước

Giữ nguyên bố cục, bảng màu và font của mẫu C. Bổ sung:
- Ba thành phần mẫu chưa có: **văn hóa**, **hỏi đáp**, **theo dõi trạng thái**.
- Header đổi nền trắng khi cuộn.
- Trạng thái lỗi và rỗng cho luồng nộp CV.
- Thanh Nộp CV cố định ở đáy trên mobile.

Cần xác nhận khi có nội dung thật: tên công ty, logo, ảnh nhân viên, danh sách vị trí, phúc lợi, thời gian phản hồi cam kết ở từng bước.
