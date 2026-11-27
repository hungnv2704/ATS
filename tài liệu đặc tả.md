# **TÀI LIỆU ĐẶC TẢ CHI TIẾT USE CASE (USE CASE SPECIFICATIONS)**

# **HỆ THỐNG TUYỂN DỤNG DOANH NGHIỆP: CAREER PORTAL & ATS**

**Dự án:** Hệ thống Quản lý Tuyển dụng & Cổng thông tin Tuyển dụng (Career Portal & ATS)  
Phiên bản: 2.0 (Bản đặc tả chi tiết toàn diện 14 Use Cases)  
Ngày cập nhật: 14/11/2026  
Chương trình đào tạo: Business Analyst (MindX BAX22)  
**Tài liệu căn cứ & Đồng bộ:**

* `Tài liệu Đặc tả Yêu cầu Chức năng (FRS) - Hệ thống Tuyển dụng (Career Portal & ATS).docx` (v2.0)  
* `BRD - Tài liệu Yêu cầu Nghiệp vụ Hệ thống ATS.docx` (v1.0)  
* `User Stories - Hệ thống ATS.docx` (v1.0)  
* `Mô hình Nghiệp vụ và Hệ thống - ATS.docx` (BPMN, Use Case Diagram, Sequence Diagrams)  
* Nghị định 13/2023/NĐ-CP về Bảo vệ dữ liệu cá nhân (PDPD)

# **PHẦN I: TỔNG QUAN HỆ THỐNG USE CASE & PHÂN BỔ TÁC NHÂN**

# **1\. Phân bổ Tác nhân (Actors)**

1. **Người dùng (Base Actor \- Public):** Khách truy cập vãng lai xem thông tin doanh nghiệp, tìm kiếm và lọc danh sách tin tuyển dụng.  
2. **Ứng viên (Candidate \- Kế thừa Người dùng):** Nộp hồ sơ ứng tuyển, xác nhận điều khoản Consent bảo vệ dữ liệu, tra cứu tiến độ ứng tuyển, tải giấy tờ Pre-boarding và phản hồi lịch phỏng vấn / Offer.  
3. **Nhân viên giới thiệu (Referrer \- Kế thừa Người dùng):** Nhân viên nội bộ xác thực danh tính để tạo mã/link giới thiệu cá nhân và theo dõi trạng thái ứng viên, kết quả thưởng Referral.  
4. **Admin (System / HR Admin):** Cấu hình danh mục hệ thống, quản trị tài khoản, thiết lập ma trận phân quyền (RBAC), kiểm soát SLA, quản lý mẫu thông báo và kiểm toán Audit Log.  
5. **Recruiter (Chuyên viên Tuyển dụng):** Vận hành phễu tuyển dụng: quản lý tin tuyển dụng trên Career Portal, đăng tin đa kênh (Multiposting), vận hành bảng Kanban, sàng lọc hồ sơ có AI hỗ trợ, điều phối phỏng vấn, soạn thảo Offer, quản lý Pre-boarding & Onboarding, chăm sóc Talent Pool và khai thác báo cáo.  
6. **Hiring Manager (Trưởng bộ phận chuyên môn):** Khởi tạo đề xuất tuyển dụng (Requisition), phối hợp hoàn thiện JD, xem và sàng lọc hồ sơ ứng viên thuộc phòng ban mình, tham gia phỏng vấn, chấm Scorecard và xem báo cáo phòng ban.  
7. **Interviewer (Người phỏng vấn):** Xem hồ sơ ứng viên được phân công, xem câu hỏi gợi ý từ AI theo khoảng trống kỹ năng (Skill Gap) và chấm điểm phiếu đánh giá độc lập (Scorecard).  
8. **Ban lãnh đạo & C\&B (Leadership & Approver):** Phê duyệt đề xuất tuyển dụng, phê duyệt gói đãi ngộ Offer (đặc biệt khi vượt khung ngân sách), kiểm duyệt hồ sơ nhân sự/thưởng referral, giám sát đồng bộ HRMS và theo dõi Dashboard toàn công ty.

# **2\. Danh mục 14 Use Cases Chuẩn Hóa Theo FRS**

| Nhóm phân hệ | Mã Use Case | Tên Use Case | Tác nhân chính | Mối quan hệ UML & Ghi chú | Lát cắt (Slice) | Ưu tiên |
| :---- | :---- | :---- | :---- | :---- | :---- | :---- |
| **Career Portal (3 UCs)** | **UC-CP-01** | Xem & Lọc tin tuyển dụng | Người dùng | Base của tính năng lọc (`<<extend>>`) | Lát 1 | Must Have |
|  | **UC-CP-02** | Nộp hồ sơ ứng tuyển & Ghi nhận Consent | Ứng viên | Bắt buộc (`<<include>>`) xác nhận đồng ý xử lý dữ liệu cá nhân (Consent) | Lát 1 | Must Have |
|  | **UC-CP-03** | Tạo link giới thiệu cá nhân | Nhân viên giới thiệu | Bắt buộc (`<<include>>`) xác thực nhân viên nội bộ | Lát 4 | Must Have |
| **ATS Nội bộ (11 UCs)** | **UC-ATS-01** | Cấu hình & Phân quyền hệ thống | Admin | Quản trị tài khoản, RBAC, danh mục động, mẫu email, SLA và Audit Log | Lát 0 | Must Have |
|  | **UC-ATS-02** | Quản lý **Career Portal** | Recruiter | Cập nhật nội dung văn hóa, hình ảnh và bài viết tuyển dụng Cập nhật Job và các chiến dịch trên career portal | Lát 1 | Should Have |
|  | **UC-ATS-03** | Quản lý vị trí tuyển dụng (Job & JD) | Recruiter, HM | Tích hợp AI phân tích tiêu chí bắt buộc (JD Analysis) | Lát 1, 2 | Must Have |
|  | **UC-ATS-04** | Quản lý đăng tuyển & Nguồn ứng viên | Recruiter | Đăng tin đa kênh (Multiposting) và cấu hình chính sách Referral | Lát 4 | Must Have |
|  | **UC-ATS-05** | Quản lý & Phê duyệt đề xuất tuyển dụng | Hiring Manager, Ban lãnh đạo & C\&B | Bắt buộc (`<<include>>`) qua bước duyệt của Ban lãnh đạo & C\&B | Lát 1 | Must Have |
|  | **UC-ATS-06** | Vận hành quy trình tuyển dụng (Kanban) | Recruiter, Hiring Manager | Sàng lọc AI (Match Score, Summary), kéo-thả chuyển vòng, bắt buộc lý do từ chối | Lát 1, 2 | Must Have |
|  | **UC-ATS-07** | Đặt lịch phỏng vấn & Nhập Scorecard | Recruiter, HM, Interviewer | Mở rộng (`<<extend>>`) từ Kanban; tích hợp kiểm tra trùng lịch và câu hỏi AI | Lát 3 | Must Have |
|  | **UC-ATS-08** | Quản lý Offer | Recruiter, Ban lãnh đạo & C\&B | Bắt buộc (`<<include>>`) qua bước duyệt đãi ngộ của Ban lãnh đạo & C\&B | Lát 3 | Must Have |
|  | **UC-ATS-09** | Quản lý Pre-boarding & Onboarding | Recruiter, Ban lãnh đạo & C\&B, Ứng viên | Thu thập hồ sơ nhận việc qua link bảo mật kèm hướng dẫn Onboarding, giới thiệu manager & buddy; mã hóa đồng bộ HRMS | Lát 4 | Must Have |
|  | **UC-ATS-10** | Quản lý kho ứng viên (Talent Pool) | Recruiter | Lưu trữ, gắn tag, AI gợi ý ứng viên cho Job mới và chạy chiến dịch Re-engagement | Lát 4 | Must Have |
|  | **UC-ATS-11** | Xem Dashboard & Báo cáo tuyển dụng | Recruiter, HM, Ban lãnh đạo & C\&B | Phễu chuyển đổi, Time-to-Hire, hiệu quả kênh và xuất dữ liệu Excel/PDF | Lát 1, 3, 4 | Must Have |

# **PHẦN II: ĐẶC TẢ CHI TIẾT CÁC USE CASE PHÂN HỆ CAREER PORTAL**

# **UC-CP-01: Xem & Lọc tin tuyển dụng**

* **Mã Use Case:** UC-CP-01  
* **Tên Use Case:** Xem & Lọc tin tuyển dụng  
* **Phân hệ:** Cổng thông tin Tuyển dụng (Career Portal)  
* **Tác nhân chính:** Người dùng (User / Guest \- Khách truy cập công khai)  
* **Tác nhân hỗ trợ:** Hệ thống ATS API Gateway, Job Service  
* **Mối quan hệ:** Điểm mở rộng (`<<extend>>`) cho tính năng Lọc tìm kiếm chi tiết  
* **Lát triển khai:** Lát 1 (Core Recruitment Pipeline)  
* **Mức độ ưu tiên:** Must Have (M)  
* **Mã FR liên quan:** FR-CP-01, FR-CP-02, FR-CP-08  
* **User Story liên quan:** E2-S1, E2-S2, E2-S3

## **1\. Mô tả tóm tắt**

Cho phép người dùng truy cập Career Portal để xem danh sách toàn bộ các vị trí tuyển dụng đang mở của doanh nghiệp; xem chi tiết bản mô tả công việc (JD), trách nhiệm, quyền lợi, địa điểm làm việc; chia sẻ tin tuyển dụng qua mạng xã hội; đồng thời cung cấp bộ công cụ tìm kiếm theo từ khóa và lọc đa tiêu chí (Phòng ban, Địa điểm, Cấp bậc, Hình thức làm việc).

## **2\. Điều kiện tiên quyết (Pre-conditions)**

1. Người dùng có thiết bị kết nối Internet và truy cập vào URL Career Portal của công ty.  
2. Hệ thống Web Server và Job Service đang vận hành ổn định.  
3. Có ít nhất một tin tuyển dụng ở trạng thái `OPEN` (Đang mở) và còn hạn nộp hồ sơ.

## **3\. Kết quả sau cùng (Post-conditions)**

* **Thành công:** Danh sách các vị trí tuyển dụng đang mở được hiển thị trực quan; người dùng tìm thấy công việc phù hợp, đọc được bản mô tả chi tiết và có thể bấm nút "Ứng tuyển ngay".  
* **Thất bại:** Hệ thống hiển thị thông báo lỗi thân thiện nếu mất kết nối hoặc thông báo không tìm thấy kết quả nếu tiêu chí lọc không khớp.

## **4\. Điểm kích hoạt (Trigger)**

Người dùng truy cập vào trang chủ hoặc mục "Cơ hội việc làm" trên Career Portal.

## **5\. Luồng sự kiện chính (Basic Flow)**

| Bước | Tác nhân (Actor) | Hệ thống (System) |
| :---- | :---- | :---- |
| 1 | Người dùng truy cập vào trang "Cơ hội việc làm" trên Career Portal. | Hệ thống gửi yêu cầu qua API Gateway đến Job Service để lấy danh sách tin tuyển dụng. |
| 2 | \- | Hệ thống truy vấn cơ sở dữ liệu (Job DB), chỉ lấy các vị trí thỏa mãn đồng thời: `status = 'OPEN'` và `expired_date >= CURRENT_DATE`. |
| 3 | \- | Hệ thống hiển thị danh sách các thẻ công việc (Job Cards) kèm thanh tìm kiếm và bộ lọc đa tiêu chí (Phòng ban, Địa điểm, Cấp bậc, Hình thức làm việc). Mỗi thẻ hiển thị: Chức danh, Phòng ban, Cấp bậc, Địa điểm, Mức lương (hoặc "Thoả thuận"), Hạn nộp. |
| 4 | Người dùng nhập từ khóa tìm kiếm (ví dụ: "Senior Java", "Kinh doanh") và/hoặc chọn các mục lọc (ví dụ: Phòng Kỹ thuật, Địa điểm Hà Nội). | Hệ thống tiếp nhận tham số (debounce 300ms đối với ô nhập chữ) và tự động lọc danh sách Job Cards theo điều kiện kết hợp (AND giữa các nhóm bộ lọc, OR bên trong cùng một nhóm). |
| 5 | Người dùng xem danh sách kết quả đã được lọc theo thời gian thực. | Hệ thống cập nhật số lượng vị trí tìm thấy (ví dụ: "Tìm thấy 5 vị trí phù hợp") và cập nhật query parameters trên thanh URL. |
| 6 | Người dùng nhấp vào một thẻ công việc cụ thể. | Hệ thống điều hướng sang trang Chi tiết vị trí tuyển dụng (`/jobs/{slug}`), hiển thị toàn bộ: Mô tả công việc, Yêu cầu năng lực/kỹ năng, Chế độ phúc lợi, Thông tin môi trường làm việc và Nút "Ứng tuyển ngay". |
| 7 | Người dùng nhấn nút "Sao chép liên kết" hoặc chọn biểu tượng chia sẻ (LinkedIn, Facebook). | Hệ thống sao chép đường dẫn trực tiếp vào bộ nhớ tạm (Clipboard) hoặc mở cửa sổ chia sẻ mạng xã hội kèm hình ảnh Open Graph chuẩn. |
| 8 | Người dùng bấm nút "Ứng tuyển ngay". | Hệ thống tự động cuộn xuống khu vực form ứng tuyển hoặc mở modal nộp đơn trực tuyến (kích hoạt **UC-CP-02**). |

## **6\. Luồng sự kiện thay thế (Alternative Flows)**

* **A1 – Bộ lọc không tìm thấy kết quả nào:**  
  * Tại bước 5, nếu không có vị trí nào thỏa mãn bộ lọc đã chọn:  
    1. Hệ thống hiển thị thông báo thân thiện: *"Rất tiếc, chưa có vị trí nào phù hợp với tiêu chí tìm kiếm của bạn."*  
    2. Hệ thống cung cấp nút *"Xóa tất cả bộ lọc"* để đưa danh sách về trạng thái ban đầu.  
    3. Hệ thống hiển thị khung *"Đăng ký nhận bản tin việc làm"*: Người dùng có thể nhập email để hệ thống tự động gửi thông báo khi công ty mở vị trí tuyển dụng mới thuộc lĩnh vực này (FR-CP-08).  
* **A2 – Người dùng truy cập từ đường dẫn trực tiếp của một Job:**  
  * Người dùng mở link trực tiếp một vị trí (qua bài đăng mạng xã hội hoặc bạn bè gửi).  
  * Hệ thống bỏ qua bước 1 đến 5 và hiển thị thẳng màn hình Chi tiết vị trí ở bước 6\.  
* A3 \- Người dùng xem danh sách hiển thị sẵn (Hot job) \- truy cập để xem  
  * Người dùng xem danh sách công việc hiển thị sẵn và truy cập vào để xem mà không tìm kiếm.  
  * Hệ thống bỏ qua bước 1 đến 4 và Bắt đầu từ bước 6

## **7\. Luồng ngoại lệ (Exception Flows)**

* **E1 – Vị trí tuyển dụng đã đóng hoặc quá hạn:**  
  * Tại bước 6 hoặc A2, người dùng truy cập vào một Job đã chuyển trạng thái `CLOSED` hoặc quá hạn nộp:  
    1. Hệ thống hiển thị banner cảnh báo: *"Vị trí này đã dừng tiếp nhận hồ sơ ứng tuyển."*  
    2. Vô hiệu hóa nút "Ứng tuyển ngay".  
    3. Gợi ý 3 vị trí tuyển dụng tương tự khác đang mở trong cùng phòng ban.  
* **E2 – Lỗi kết nối dịch vụ Job Service:**  
  * Tại bước 1, hệ thống không thể tải dữ liệu: hiển thị thông báo lỗi kỹ thuật *"Hệ thống đang bảo trì, vui lòng quay lại sau ít phút"* kèm mã theo dõi lỗi.

## **8\. Quy tắc nghiệp vụ (Business Rules)**

* **BR-01 & BR-04:** Tuyệt đối không hiển thị các tin tuyển dụng ở trạng thái `DRAFT` (Nháp) hoặc `PENDING_APPROVAL` (Chờ duyệt).  
* Bảo mật thông tin nội bộ: Không hiển thị khung ngân sách lương nội bộ hoặc danh tính Hiring Manager nếu tin tuyển dụng cài đặt chế độ ẩn.

# **UC-CP-02: Nộp hồ sơ ứng tuyển & Ghi nhận Consent**

* **Mã Use Case:** UC-CP-02  
* **Tên Use Case:** Nộp hồ sơ ứng tuyển & Ghi nhận Consent  
* **Phân hệ:** Cổng thông tin Tuyển dụng (Career Portal)  
* **Tác nhân chính:** Ứng viên (Candidate)  
* **Tác nhân hỗ trợ:** ATS API Gateway, Candidate Service, Resume Parsing Service, Matching Engine, Notification Service  
* **Mối quan hệ:** Bắt buộc (`<<include>>`) xác nhận đồng ý xử lý dữ liệu cá nhân (Consent)  
* **Lát triển khai:** Lát 1 (Core Pipeline) & Lát 2 (AI Processing)  
* **Mức độ ưu tiên:** Must Have (M)  
* **Mã FR liên quan:** FR-CP-03, FR-CP-04, FR-CP-05, FR-CP-06, FR-CP-07, FR-CAN-10, FR-AI-01, FR-NOT-03  
* **User Story liên quan:** E2-S4, E2-S5, E2-S6, E2-S7, E2-S8, AC-05, AC-06, AC-07, AC-08, AC-09, AC-16, AC-17

## **1\. Mô tả tóm tắt**

Cho phép ứng viên nộp hồ sơ trực tuyến vào một vị trí tuyển dụng đang mở. Ứng viên điền thông tin cá nhân cơ bản, tải lên file CV (PDF/DOCX dung lượng tối đa 5MB), trả lời câu hỏi sàng lọc (nếu có), nhập mã giới thiệu (nếu có) và bắt buộc tích chọn đồng ý cho doanh nghiệp thu thập, xử lý dữ liệu cá nhân theo Nghị định 13/2023/NĐ-CP. Hệ thống kiểm tra chống trùng lặp, lưu trữ hồ sơ, ghi nhận Consent log, kích hoạt bóc tách CV ngầm và gửi email xác nhận nộp hồ sơ kèm đường link tra cứu trạng thái bảo mật cho ứng viên.

## **2\. Điều kiện tiên quyết (Pre-conditions)**

1. Tin tuyển dụng (Job) đang ở trạng thái `OPEN` và chưa quá hạn nộp hồ sơ.  
2. Ứng viên chuẩn bị sẵn tệp CV hợp lệ trên thiết bị.

## **3\. Kết quả sau cùng (Post-conditions)**

* **Thành công:**  
  1. Bản ghi `Candidate` được tạo mới hoặc cập nhật trong cơ sở dữ liệu tập trung.  
  2. Bản ghi `Application` được tạo ở trạng thái ban đầu `NEW` (Mới nộp) gắn với Job tương ứng trên bảng Kanban.  
  3. Bản ghi nhật ký Consent (`consent_log`) được lưu vết an toàn (Thời điểm, IP, phiên bản điều khoản).  
  4. Tệp CV được lưu trữ tại kho tài liệu và đẩy vào hàng đợi xử lý bóc tách CV (Resume Parsing) & tính điểm Match Score tự động.  
  5. Ứng viên nhận được email xác nhận nộp hồ sơ thành công chứa mã hồ sơ và đường dẫn tra cứu tiến trình.  
* **Thất bại:** Hệ thống chặn nộp đơn, không lưu dữ liệu rác và thông báo lý do rõ ràng cho ứng viên (sai tệp, thiếu thông tin, chưa tick Consent, chưa trả lời các câu hỏi có tick dấu bắt buộc)

## **4\. Điểm kích hoạt (Trigger)**

Ứng viên nhấn nút "Ứng tuyển ngay" tại trang chi tiết tin tuyển dụng.

## **5\. Luồng sự kiện chính (Basic Flow)**

| Bước | Tác nhân (Actor) | Hệ thống (System) |
| :---- | :---- | :---- |
| 1 | Ứng viên nhấn nút "Ứng tuyển ngay" tại trang chi tiết vị trí tuyển dụng. | Hệ thống hiển thị biểu mẫu nộp hồ sơ trực tuyến gồm: Các trường thông tin cá nhân (Họ tên, Email, Số điện thoại, Link LinkedIn/Portfolio), khu vực tải tệp CV, danh sách câu hỏi sàng lọc của Job (nếu có-có thểcó tuỳ chọnbắt buộc chocác trườngdữ liệunày \-đượccấuhình trong quảnlývị trí tuyểndụng), ô nhập Mã giới thiệu (nếu có), và hộp kiểm Điều khoản Bảo vệ Dữ liệu Cá nhân (Consent).; mã xác nhận OTP (bắt buộc) |
| 2 | Ứng viên điền đầy đủ các trường thông tin bắt buộc và tải lên tệp CV từ máy tính hoặc điện thoại. | Hệ thống thực hiện kiểm tra định dạng dữ liệu phía client: Regex Email hợp lệ, Số điện thoại đúng định dạng quốc gia/quốc tế, kiểm tra phần mở rộng tệp (`.pdf`, `.doc`, `.docx`) và dung lượng tệp (`<= 5MB`). |
| 3 | Ứng viên trả lời các câu hỏi sàng lọc (ví dụ: "Số năm kinh nghiệm ReactJS?", "Mức lương kỳ vọng?",cáccâuhỏi chuyênmoon khácnếuđược thiếtlập) và nhập Mã nhân viên giới thiệu (nếu được giới thiệu). | Hệ thống ghi nhận câu trả lời và tự động kiểm tra tính hợp lệ của mã giới thiệu trong cơ sở dữ liệu nhân viên. |
| 4 | Ứng viên đọc điều khoản bảo vệ dữ liệu và tích chọn ô checkbox: *"Tôi xác nhận đã đọc, hiểu rõ và đồng ý cho phép Doanh nghiệp thu thập và xử lý dữ liệu cá nhân của tôi phục vụ mục đích tuyển dụng theo Quy chế bảo mật dữ liệu."* | Hệ thống mở khóa nút "Gửi hồ sơ ứng tuyển". |
| 5 | Ứng viên nhấn nút "Gửi hồ sơ ứng tuyển". | Hệ thống gửi gói dữ liệu (Payload) qua API Gateway đến Candidate Service. |
| 6 | \- | **Kiểm tra chống trùng lặp (BR-05 / AC-08):** Hệ thống tìm kiếm theo Email trong Candidate DB:- *Trường hợp 1 (Chưa tồn tại):* Khởi tạo bản ghi `Candidate` mới.- *Trường hợp 2 (Đã tồn tại):* Cập nhật thông tin liên hệ mới nhất và gắn đơn ứng tuyển `Application` mới vào hồ sơ ứng viên sẵn có (giữ nguyên lịch sử các lần ứng tuyển trước). |
| 7 | \- | Hệ thống tạo bản ghi `Application` với trạng thái `NEW` (Mới nộp) thuộc Job tương ứng, liên kết mã Referrer hợp lệ (nếu có). |
| 8 | \- | **Ghi nhận Consent (BR-02 / AC-05):** Hệ thống lưu bản ghi `consent_log`: `{ candidate_id, consent_agreed: true, consent_version: 'v2.0', ip_address, timestamp }`. |
| 9 | \- | Hệ thống lưu tệp CV vào kho lưu trữ tệp an toàn (Document Store), tạo tác vụ nền bất đồng bộ (Background Job) chuyển đến Resume Parsing Service để bóc tách thông tin và Matching Engine để tính toán Match Score ban đầu. |
| 10 | \- | Hệ thống kích hoạt Notification Service gửi email xác nhận tự động tới địa chỉ email của ứng viên, cung cấp Mã hồ sơ và Đường link tra cứu trạng thái bí mật (Secret Tracking Link). |
| 11 | \- | Hệ thống hiển thị màn hình thông báo: *"Nộp hồ sơ thành công\! Đội ngũ tuyển dụng đã tiếp nhận hồ sơ và sẽ liên hệ với bạn trong thời gian sớm nhất."* |

## **6\. Luồng sự kiện thay thế (Alternative Flows)**

* **A1 – Ứng viên ứng tuyển qua đường link giới thiệu nội bộ (Referral Link):**  
  * Tại bước 1, ứng viên mở đường dẫn có tham số `?ref=NV12345`. (Mã referral là mã nhân viên)  
  * Tại bước 3, hệ thống tự động điền và khóa trường Mã giới thiệu, đồng thời hiển thị huy hiệu xác nhận: *"Bạn đang được giới thiệu bởi \[Họ tên nhân viên\] \- Phòng \[Tên phòng\]"*.  
* **A2 – Tích chọn đồng ý nhận tin tuyển dụng tương lai (Talent Pool Consent):**  
  * Bên dưới điều khoản bắt buộc, ứng viên tích chọn thêm checkbox tùy chọn: *"Tôi đồng ý cho phép Công ty lưu trữ hồ sơ và liên hệ với tôi khi có các cơ hội nghề nghiệp phù hợp trong tương lai."*  
  * Tại bước 8, hệ thống gắn cờ `marketing_consent = TRUE`, cho phép hệ thống tự động đưa ứng viên vào các chiến dịch Re-engagement sau này (tuân thủ **BR-05**).

## **7\. Luồng ngoại lệ (Exception Flows)**

* **E1 – Ứng viên chưa tích chọn đồng ý xử lý dữ liệu (AC-05):**  
  * Tại bước 5, nếu ứng viên cố tình bấm gửi khi chưa tích chọn Consent: hệ thống chặn gửi dữ liệu, viền đỏ vùng điều khoản, hiển thị thông báo lỗi: *"Bạn bắt buộc phải đồng ý với chính sách xử lý dữ liệu cá nhân để nộp hồ sơ."* Toàn bộ thông tin và tệp CV đã tải lên được giữ nguyên trên biểu mẫu.  
* **E2 – Tệp CV sai định dạng hoặc vượt quá dung lượng 5MB (AC-07):**  
  * Tại bước 2, ứng viên tải lên file `.zip`, `.exe`, `.png` hoặc file PDF dung lượng 8MB: hệ thống từ chối tệp ngay lập tức, hiển thị thông báo lỗi: *"Chỉ hỗ trợ tệp định dạng PDF, DOC, DOCX có dung lượng tối đa 5MB."*  
* **E3 – Tệp CV bị lỗi cấu trúc hoặc là ảnh scan không đọc được text (AC-17):**  
  * Tại bước 9, Resume Parsing Service không thể bóc tách cấu trúc do file bị hỏng hoặc ảnh scan: hệ thống vẫn lưu trữ tệp gốc an toàn, tạo Application ở trạng thái `NEW` trên Kanban và gắn nhãn cảnh báo màu vàng: `[Chờ xử lý thủ công]`. Luồng nộp đơn của ứng viên vẫn thành công trọn vẹn, không bị gián đoạn.  
* **E4 – Mã giới thiệu không hợp lệ hoặc nhân viên tự giới thiệu chính mình (AC-09, AC-10):**  
  * Hệ thống phát hiện mã referral không tồn tại hoặc email ứng viên trùng với email của chính nhân viên giới thiệu: hệ thống hiển thị thông báo nhẹ: *"Mã giới thiệu không hợp lệ. Đơn của bạn vẫn được tiếp nhận theo kênh thông thường (Career Portal)."* và cho phép nộp tiếp.

## **8\. Quy tắc nghiệp vụ (Business Rules)**

* **BR-02 (Tuân thủ PDPD):** Bắt buộc phải có bản ghi xác nhận Consent trước khi lưu trữ và xử lý hồ sơ. Tuyệt đối không để lộ điểm đánh giá AI hay các ghi chú nội bộ cho ứng viên.  
* **BR-05 (Chống trùng lặp):** Nhận diện duy nhất ứng viên qua địa chỉ Email. Không tạo hai bản ghi `Candidate` cho cùng một người.

# **UC-CP-03: Tạo link giới thiệu cá nhân & Xác thực nhân viên**

* **Mã Use Case:** UC-CP-03  
* **Tên Use Case:** Tạo link giới thiệu cá nhân & Xác thực nhân viên  
* **Phân hệ:** Cổng thông tin Tuyển dụng / Referral Service  
* **Tác nhân chính:** Nhân viên giới thiệu (Referrer)  
* **Tác nhân hỗ trợ:** ATS API Gateway, Recruitment Posting Service, Identity Service  
* **Mối quan hệ:** Bắt buộc (`<<include>>`) xác thực thông tin nhân viên nội bộ  
* **Lát triển khai:** Lát 4 (Multiposting & Referral)  
* **Mức độ ưu tiên:** Must Have (M)  
* **Mã FR liên quan:** FR-JP-10, FR-JP-11, FR-JP-14, FR-JP-15  
* **User Story liên quan:** E12-S4, E12-S6, E12-S7, AC-09, AC-10, AC-15

## **1\. Mô tả tóm tắt**

Cho phép nhân viên chính thức đang làm việc tại doanh nghiệp xác thực danh tính để tạo mã giới thiệu duy nhất (Referral Code) và đường liên kết tuyển dụng cá nhân hóa (Referral Link) cho từng vị trí tuyển dụng đang mở. Nhân viên có thể chia sẻ đường link này cho bạn bè, người quen và theo dõi tiến trình tuyển dụng của ứng viên mình giới thiệu cũng như số tiền thưởng đạt được.

## **2\. Điều kiện tiên quyết (Pre-conditions)**

1. Nhân viên sở hữu email doanh nghiệp hợp lệ đang hoạt động trong danh bạ nhân sự.  
2. Vị trí tuyển dụng đang ở trạng thái `OPEN` và được áp dụng chính sách thưởng Referral.

## **3\. Kết quả sau cùng (Post-conditions)**

* **Thành công:** Đường link giới thiệu duy nhất chứa mã định danh nhân viên được tạo thành công dạng: `https://career.domain.com/jobs/{slug}?ref={employee_id}`.  
* Bản ghi liên kết được lưu vào cơ sở dữ liệu để phục vụ việc ghi nhận nguồn và tính thưởng tự động khi ứng viên trúng tuyển.

## **4\. Điểm kích hoạt (Trigger)**

Nhân viên nhấn nút "Lấy link giới thiệu" tại trang chi tiết tin tuyển dụng hoặc truy cập vào trang Referral Portal nội bộ.

## **5\. Luồng sự kiện chính (Basic Flow)**

| Bước | Tác nhân (Actor) | Hệ thống (System) |
| :---- | :---- | :---- |
| 1 | Nhân viên mở trang chi tiết một vị trí tuyển dụng và nhấn nút "Lấy link giới thiệu" (Refer a Friend). | Hệ thống mở modal yêu cầu xác thực danh tính nhân viên nội bộ. |
| 2 | Nhân viên nhập địa chỉ email doanh nghiệp (ví dụ: nguyen.van.a@company.com). | Hệ thống kiểm tra đuôi domain email và tra cứu trạng thái nhân viên trong cơ sở dữ liệu nhân sự. |
| 3 | \- | Hệ thống gửi một mã xác thực OTP gồm 6 chữ số tới hộp thư nội bộ của nhân viên (hoặc chuyển hướng xác thực nhanh qua SSO Google/Microsoft 365). |
| 4 | Nhân viên kiểm tra email, nhập mã OTP vào modal xác thực và bấm "Xác nhận". | Hệ thống xác thực mã OTP, kiểm tra tính hợp lệ và lấy ra `employee_id` tương ứng. |
| 5 | \- | Hệ thống sinh đường link giới thiệu cá nhân độc nhất cho vị trí này, lưu bản ghi tracking vào cơ sở dữ liệu và hiển thị giao diện chia sẻ. |
| 6 | \- | Hệ thống hiển thị: Đường link giới thiệu riêng, Nút "Sao chép link", Nút chia sẻ trực tiếp (Facebook, LinkedIn, Zalo,Message), và tóm tắt chính sách thưởng Referral của vị trí (ví dụ: "Thưởng 5.000.000 VNĐ khi ứng viên qua thử việc"). |
| 7 | Nhân viên nhấp "Sao chép link" để gửi cho bạn bè hoặc chọn nút chia sẻ. | Hệ thống sao chép liên kết vào Clipboard và thông báo: *"Đã sao chép link giới thiệu thành công\!"*. |

## **6\. Luồng sự kiện thay thế (Alternative Flows)**

* **A1 – Nhân viên đã đăng nhập sẵn qua cổng SSO nội bộ (Intranet):**  
  * Tại bước 1, nếu nhân viên đã có phiên đăng nhập SSO hợp lệ, hệ thống tự động nhận diện danh tính và bỏ qua bước 2, 3, 4, hiển thị ngay link giới thiệu ở bước 6\.  
* **A2 – Nhân viên theo dõi danh sách ứng viên đã giới thiệu:**  
  * Nhân viên truy cập mục "Lịch sử giới thiệu của tôi" trên Referral Portal. Hệ thống hiển thị danh sách các ứng viên đã nộp qua link của nhân viên, trạng thái hiện tại (Đang phỏng vấn, Đã nhận việc, Không đạt) và trạng thái khoản thưởng (Đang chờ, Đủ điều kiện nhận thưởng) mà không làm lộ các đánh giá chuyên môn nội bộ.

## **7\. Luồng ngoại lệ (Exception Flows)**

* **E1 – Email không thuộc danh bạ nhân sự hoặc nhân viên đã nghỉ việc:**  
  * Tại bước 2, nếu email không hợp lệ hoặc trạng thái nhân viên là `INACTIVE`: hệ thống báo lỗi: *"Địa chỉ email không đủ điều kiện tham gia chương trình Giới thiệu ứng viên nội bộ."*  
* **E2 – Nhập sai OTP quá 3 lần:**  
  * Tại bước 4, nếu nhân viên nhập sai mã xác thực quá 3 lần: hệ thống hủy mã OTP và khóa tạm thời tính năng xác thực trong 15 phút.

## **8\. Quy tắc nghiệp vụ (Business Rules)**

* **BR-06 (Chống gian lận Referral):** Nhân viên không thể tự giới thiệu chính mình; trường hợp ứng viên nộp qua link của nhiều nhân viên khác nhau, quyền lợi thưởng referral được ghi nhận cho nhân viên có liên kết được ứng viên sử dụng nộp đầu tiên.

# **PHẦN III: ĐẶC TẢ CHI TIẾT CÁC USE CASE PHÂN HỆ ATS NỘI BỘ**

# **UC-ATS-01: Cấu hình & Phân quyền hệ thống**

* **Mã Use Case:** UC-ATS-01  
* **Tên Use Case:** Cấu hình & Phân quyền hệ thống  
* **Phân hệ:** Quản trị Hệ thống ATS (System Administration)  
* **Tác nhân chính:** Admin (Quản trị viên Hệ thống / HR Admin)  
* **Tác nhân hỗ trợ:** ATS API Gateway, Database Management Service  
* **Mối quan hệ:** Độc lập (Cung cấp dữ liệu nền tảng cho toàn bộ hệ thống)  
* **Lát triển khai:** Lát 0 (Core Platform & Infrastructure)  
* **Mức độ ưu tiên:** Must Have (M)  
* **Mã FR liên quan:** FR-ADM-01, FR-ADM-02, FR-ADM-03, FR-ADM-04, FR-ADM-05, FR-GW-02, FR-GW-04, NFR-06  
* **User Story liên quan:** E1-S1, E1-S2, E1-S3, E1-S4, E1-S5, AC-01, AC-02, AC-03, AC-04

## **1\. Mô tả tóm tắt**

Cung cấp cho Quản trị viên khả năng **quản lý toàn diện** các thiết lập vận hành của hệ thống ATS, bao gồm: quản lý tài khoản người dùng nội bộ, phân quyền vai trò (RBAC) với 5 vai trò chuẩn, cô lập phạm vi truy cập dữ liệu theo phòng ban, quản lý danh mục động (phòng ban, cấp bậc, địa điểm làm việc, nguồn ứng viên, danh mục lý do từ chối), cấu hình số cấp phê duyệt đề xuất tuyển dụng, quản trị kho mẫu thông báo email song ngữ có biến động, thiết lập tham số cảnh báo SLA và tra cứu nhật ký kiểm toán hệ thống (Audit Log).

## **2\. Điều kiện tiên quyết (Pre-conditions)**

Admin đã đăng nhập thành công vào ATS Portal với tài khoản có quyền `ROLE_ADMIN`.

## **3\. Kết quả sau cùng (Post-conditions)**

* **Thành công:** Các tài khoản mới được kích hoạt, phân quyền chính xác; danh mục động và mẫu thông báo được cập nhật có hiệu lực ngay lập tức cho các giao dịch mới mà không ảnh hưởng đến tính toàn vẹn của dữ liệu cũ; các hành động nhạy cảm được ghi log đầy đủ.  
* **Thất bại:** Hệ thống báo lỗi và giữ nguyên trạng thái cấu hình hiện tại nếu dữ liệu nhập vi phạm ràng buộc toàn vẹn.

## **4\. Điểm kích hoạt (Trigger)**

Admin truy cập vào menu "Cài đặt hệ thống" (System Settings) trên thanh điều hướng ATS.

## **5\. Luồng sự kiện chính (Basic Flow)**

| Bước | Tác nhân (Actor) | Hệ thống (System) |
| :---- | :---- | :---- |
| 1 | Admin chọn mục "Quản lý Người dùng & Phân quyền" (User & Role Management). | Hệ thống hiển thị danh sách người dùng nội bộ kèm vai trò (Admin, Recruiter, Hiring Manager, Interviewer, Ban lãnh đạo & C\&B), phòng ban trực thuộc và trạng thái tài khoản. |
| 2 | Admin nhấn "Tạo tài khoản mới", nhập thông tin (Họ tên, Email, Phòng ban) và chọn Vai trò gán cho tài khoản. | Hệ thống kiểm tra tính duy nhất của email, khởi tạo tài khoản, sinh mật khẩu ngẫu nhiên an toàn và gửi email kích hoạt tài khoản cho nhân sự. |
| 3 | Admin chuyển sang tab "Cấu hình Danh mục" (Master Data Management). | Hệ thống hiển thị các bảng danh mục quản trị: Phòng ban, Địa điểm văn phòng, Cấp bậc, Nguồn ứng viên, Danh mục lý do từ chối ứng viên. |
| 4 | Admin thực hiện Thêm/Sửa/Kích hoạt/Vô hiệu hóa một giá trị danh mục (ví dụ: thêm lý do từ chối mới: *"Không đáp ứng yêu cầu ngoại ngữ"*). | Hệ thống lưu thay đổi; áp dụng ngay lập tức cho các biểu mẫu nhập liệu mới mà không làm thay đổi các bản ghi lịch sử đã sử dụng danh mục cũ. |
| 5 | Admin chuyển sang tab "Cấu hình Quy trình & SLA" (Workflow & SLA Settings). | Hệ thống hiển thị thiết lập số cấp duyệt đề xuất tuyển dụng (mặc định 2 cấp: Trưởng phòng \-\> C\&B/Ban Giám đốc) và ngưỡng cảnh báo SLA trên Kanban (3 ngày đối với Sàng lọc, 5 ngày đối với Phỏng vấn). |
| 6 | Admin điều chỉnh tham số SLA hoặc cấu hình chuỗi phê duyệt theo từng phòng ban đặc thù và nhấn "Lưu thiết lập". | Hệ thống cập nhật bảng tham số cấu hình hệ thống `system_configs`. |
| 7 | Admin chuyển sang tab "Mẫu thông báo" (Notification Templates). | Hệ thống hiển thị danh sách mẫu email (Xác nhận nộp đơn, Mời phỏng vấn, Từ chối, Gửi Offer, Nhắc lịch) hỗ trợ song ngữ (Tiếng Việt & Tiếng Anh) và các biến động (`{candidate_name}`, `{job_title}`, `{interview_time}`). |
| 8 | Admin chỉnh sửa nội dung mẫu email, xem trước giao diện hiển thị (Preview) và nhấn "Cập nhật mẫu". | Hệ thống lưu phiên bản mẫu thông báo mới. |
| 9 | Admin truy cập mục "Nhật ký kiểm toán" (Audit Log). | Hệ thống hiển thị bảng ghi vết toàn bộ các thao tác nhạy cảm: Thời điểm, Tác nhân thực hiện, Địa chỉ IP, Đối tượng tác động, Hành động (Xem, Sửa, Xóa, Đổi trạng thái, Xuất file). Cho phép Admin lọc theo thời gian, người dùng và hành động. |

## **6\. Luồng sự kiện thay thế (Alternative Flows)**

* **A1 – Đặt lại dữ liệu thử nghiệm về trạng thái ban đầu (Sample Data Reset \- NFR-L2):**  
  * Trên môi trường kiểm thử/chạy thử trên máy cá nhân, Admin nhấn nút *"Khôi phục dữ liệu mẫu (1-Click Reset)"*.  
  * Hệ thống yêu cầu nhập mật khẩu xác nhận của Admin. Sau khi xác nhận, hệ thống xóa dữ liệu tạm và nạp lại chính xác: 3 Job mẫu, 6 tài khoản người dùng theo 5 vai trò và bộ 20 CV mẫu chuẩn hóa.  
* **A2 – Xử lý yêu cầu xóa dữ liệu cá nhân theo Nghị định 13/2023/NĐ-CP (AC-18):**  
  * Admin vào tab "Tuân thủ dữ liệu (PDPD)", chọn một yêu cầu xóa dữ liệu đã được ứng viên xác thực và bấm *"Thực thi xóa dữ liệu"*.  
  * Hệ thống xóa vĩnh viễn tệp CV gốc, xóa vector embedding trong Vector DB, ẩn danh hóa thông tin định danh cá nhân (họ tên, email, SĐT) trong Candidate DB, chỉ giữ lại các chỉ số thống kê tổng hợp và ghi một dòng Audit Log hành động xóa.

## **7\. Luồng ngoại lệ (Exception Flows)**

* **E1 – Người dùng không đủ quyền truy cập (AC-02):**  
  * Người dùng có vai trò `Recruiter` hoặc `Hiring Manager` cố tình gọi API cài đặt hệ thống hoặc truy cập URL `/admin/settings`: API Gateway chặn yêu cầu ngay lập tức, trả về mã lỗi `HTTP 403 Forbidden` và ghi nhận một cảnh báo an ninh vào Audit Log.  
* **E2 – Cố tình xóa giá trị danh mục đang được sử dụng:**  
  * Admin cố tình xóa cứng một Phòng ban hoặc Lý do từ chối đang gắn với hàng trăm hồ sơ: hệ thống chặn thao tác xóa cứng, hiển thị thông báo: *"Dữ liệu này đang được sử dụng. Bạn chỉ có thể chọn 'Vô hiệu hóa' để ngừng áp dụng cho tương lai."*

## **8\. Quy tắc nghiệp vụ (Business Rules)**

* **BR-01 (Phân quyền & Cô lập dữ liệu):** Hiring Manager chỉ được phân quyền xem dữ liệu thuộc phòng ban của mình; Admin có trách nhiệm cấu hình đúng mã phòng ban cho từng tài khoản HM.  
* **Audit Trail Immutability (NFR-06):** Bảng `audit_logs` là bảng chỉ ghi thêm (Append-only); không một tài khoản nào (kể cả Admin cấp cao nhất) có quyền sửa hoặc xóa các bản ghi nhật ký kiểm toán.

# **UC-ATS-02: Quản lý website tuyển dụng**

* **Mã Use Case:** UC-ATS-02  
* **Tên Use Case:** Quản lý website tuyển dụng  
* **Phân hệ:** Quản trị Tuyển dụng ATS / CMS Portal  
* **Tác nhân chính:** Recruiter  
* **Tác nhân hỗ trợ:** Admin, ATS API Gateway  
* **Mối quan hệ:** Độc lập  
* **Lát triển khai:** Lát 1 (Core Pipeline)  
* **Mức độ ưu tiên:** Should Have (S)  
* **Mã FR liên quan:** FR-ADM-04, Model 3.11  
* **User Story liên quan:** E1-S4

## **1\. Mô tả tóm tắt**

Cho phép Recruiter trực tiếp quản lý và cập nhật nội dung truyền thông thương hiệu tuyển dụng (Employer Branding) trên Career Portal mà không cần nhờ đến đội ngũ kỹ thuật lập trình, bao gồm: thay đổi banner trang chủ, cập nhật thông điệp tuyển dụng, bài viết giới thiệu văn hóa công ty, chính sách phúc lợi, hình ảnh môi trường làm việc và thông tin các sự kiện tuyển dụng / hội thảo nghề nghiệp.

## **2\. Điều kiện tiên quyết (Pre-conditions)**

Recruiter đã đăng nhập thành công vào ATS Portal với quyền quản trị nội dung website.

## **3\. Hậu điều kiện (Post-conditions)**

* Thành công: Nội dung mới được xuất bản và hiển thị ngay lập tức trên Career Portal cho người dùng công khai.  
* Thất bại: Hệ thống cảnh báo lỗi định dạng ảnh hoặc vượt quá kích thước cho phép.

## **4\. Điểm kích hoạt (Trigger)**

Recruiter chọn mục "Quản lý Website Tuyển dụng" (Career Portal CMS) trên thanh menu ATS.

## **5\. Luồng sự kiện chính (Basic Flow)**

| Bước | Tác nhân (Actor) | Hệ thống (System) |
| :---- | :---- | :---- |
| 1 | Recruiter truy cập phân hệ Quản lý Website Tuyển dụng. | Hệ thống hiển thị các khu vực nội dung có thể tùy biến trên Career Portal: Banner chính, Khối giá trị văn hóa (Core Values), Quyền lợi nhân viên (Benefits), Hình ảnh hoạt động (Life at Company) và Thông tin liên hệ. |
| 2 | Recruiter chỉnh sửa văn bản tiêu đề banner, thông điệp tuyển dụng và tải lên hình ảnh mới. | Hệ thống kiểm tra dung lượng ảnh (`<= 2MB`), định dạng (`JPG`, `PNG`, `WEBP`) và hiển thị khung cắt ảnh chuẩn tỉ lệ màn hình. |
| 3 | Recruiter xem trước giao diện hiển thị trên 2 chế độ: Màn hình máy tính (Desktop) và Điện thoại (Mobile). | Hệ thống render giao diện giả lập theo thời gian thực (Live Preview). |
| 4 | Recruiter nhấn nút "Xuất bản thay đổi" (Publish). | Hệ thống lưu nội dung vào cơ sở dữ liệu CMS, xóa bộ nhớ đệm (Cache Flush) và cập nhật ngay lên Career Portal công khai. |

## **6\. Luồng sự kiện thay thế (Alternative Flows)**

* **A1 – Lưu bản nháp (Save Draft):**  
  * Tại bước 4, Recruiter chọn "Lưu nháp". Hệ thống lưu trạng thái nháp và chưa áp dụng ra website công khai cho đến khi được duyệt xuất bản.

## **7\. Luồng ngoại lệ (Exception Flows)**

* **E1 – Tải lên tệp hình ảnh không hợp lệ:**  
  * Recruiter tải lên file ảnh có dung lượng 10MB hoặc tệp sai định dạng (`.bmp`, `.gif`). Hệ thống báo lỗi và yêu cầu nén ảnh hoặc chọn tệp đúng quy định.

## **8\. Quy tắc nghiệp vụ (Business Rules)**

* Nội dung xuất bản phải tuân thủ quy chuẩn nhận diện thương hiệu của doanh nghiệp; mọi thao tác xuất bản nội dung được ghi lại trong nhật ký kiểm toán.

# **UC-ATS-03: Quản lý vị trí tuyển dụng (Job & JD)**

* **Mã Use Case:** UC-ATS-03  
* **Tên Use Case:** Quản lý vị trí tuyển dụng (Job & JD)  
* **Phân hệ:** Quản trị Vị trí Tuyển dụng (Job Service)  
* **Tác nhân chính:** Recruiter, Hiring Manager  
* **Tác nhân hỗ trợ:** ATS API Gateway, JD Analysis Service (AI), Matching Engine  
* **Mối quan hệ:** Độc lập (Nhận dữ liệu từ UC-ATS-05 sau khi duyệt Requisition)  
* **Lát triển khai:** Lát 1 (Job Management) & Lát 2 (AI JD Analysis)  
* **Mức độ ưu tiên:** Must Have (M)  
* **Mã FR liên quan:** FR-JOB-01, FR-JOB-02, FR-JOB-03, FR-JOB-04, FR-JOB-05, FR-JOB-06, FR-JOB-07, FR-JOB-10, FR-JOB-11, FR-JOB-12, BR-01, BR-04, BR-07  
* **User Story liên quan:** E4-S1, E4-S2, E4-S3, E4-S4, E4-S5, E4-S6, AC-11, AC-12

## **1\. Mô tả tóm tắt**

Cho phép Recruiter và Hiring Manager quản lý toàn bộ vòng đời của vị trí tuyển dụng: tạo mới từ Requisition đã được duyệt, soạn thảo và hoàn thiện bản mô tả công việc (JD), kích hoạt AI phân tích JD (JD Analysis) để tự động trích xuất các tiêu chí bắt buộc (Must-have skills), tiêu chí ưu tiên (Nice-to-have), kinh nghiệm và học vấn; cấu hình các vòng tuyển dụng trên phễu Kanban; phân công hội đồng tuyển dụng; cấu hình câu hỏi sàng lọc; và điều khiển trạng thái vòng đời của Job (Nháp, Đã duyệt, Đang mở, Tạm dừng, Đã đóng).

## **2\. Điều kiện tiên quyết (Pre-conditions)**

1. Recruiter hoặc Hiring Manager đã đăng nhập vào hệ thống ATS.  
2. Để chuyển Job sang trạng thái `OPEN` (Đang mở), bắt buộc phải có một Đề xuất tuyển dụng (Requisition) tương ứng đã được Ban lãnh đạo & C\&B phê duyệt thành công (**BR-01, BR-04**).

## **3\. Kết quả sau cùng (Post-conditions)**

* **Thành công:** Vị trí tuyển dụng được thiết lập đầy đủ tiêu chí, bộ tiêu chí đánh giá chuẩn hóa được lưu phiên bản, Job chuyển sang trạng thái `OPEN` và tự động xuất hiện trên Career Portal để tiếp nhận ứng viên.  
* **Thất bại:** Hệ thống chặn mở Job nếu chưa gắn với Requisition đã duyệt hoặc thông tin bắt buộc còn thiếu.

## **4\. Điểm kích hoạt (Trigger)**

Recruiter mở danh sách Requisition đã duyệt và chọn "Khởi tạo Job" hoặc chọn "Tạo vị trí tuyển dụng mới".

## **5\. Luồng sự kiện chính (Basic Flow)**

| Bước | Tác nhân (Actor) | Hệ thống (System) |
| :---- | :---- | :---- |
| 1 | Recruiter chọn chức năng "Quản lý Vị trí Tuyển dụng" \-\> "Tạo Job mới" và chọn liên kết với một Đề xuất tuyển dụng (Requisition) đã được duyệt. | Hệ thống tự động nạp các thông tin đã duyệt từ Requisition: Tên vị trí, Phòng ban, Cấp bậc, Số lượng cần tuyển, Khung ngân sách lương, Ngày cần nhân sự. |
| 2 | Recruiter soạn thảo nội dung chi tiết: Trách nhiệm công việc, Yêu cầu năng lực/kỹ năng, Quyền lợi và Hạn nộp hồ sơ. | Hệ thống cung cấp trình soạn thảo Rich-Text Editor hỗ trợ định dạng chuyên nghiệp. |
| 3 | Recruiter nhấn nút "Phân tích JD bằng AI" (AI Analyze JD). | Hệ thống gửi nội dung văn bản JD sang dịch vụ JD Analysis Service (kết hợp LLM và thư viện NLP). |
| 4 | \- | Hệ thống bóc tách tự động và hiển thị bảng Tiêu chí Đánh giá Chuẩn hóa gồm:- Kỹ năng bắt buộc (Must-have skills) kèm số năm kinh nghiệm tối thiểu.- Kỹ năng ưu tiên (Nice-to-have skills).- Trình độ học vấn & Chứng chỉ yêu cầu.- Trọng số tính điểm phù hợp (Match Score Weight). |
| 5 | Recruiter kiểm tra các tiêu chí do AI đề xuất, thực hiện chỉnh sửa, thêm/bớt kỹ năng hoặc thay đổi trọng số nếu cần, sau đó nhấn "Xác nhận bộ tiêu chí". | Hệ thống lưu bộ tiêu chí chuẩn hóa vào bảng `job_criteria` và lưu mã phiên bản JD (`jd_version = 1.0`). |
| 6 | Recruiter thiết lập Quy trình tuyển dụng cho Job: chọn các vòng phỏng vấn (Vòng 1: Phỏng vấn HR, Vòng 2: Phỏng vấn Kỹ thuật), phân công thành viên hội đồng tuyển dụng (Hiring Manager, Interviewer) và thiết lập các câu hỏi sàng lọc nhanh trên Career Portal. | Hệ thống cấu hình luồng Kanban riêng cho Job này và phân quyền truy cập cho các nhân sự được chỉ định. |
| 7 | Recruiter nhấn nút "Đăng tuyển (Mở Job)". | Hệ thống kiểm tra điều kiện tiên quyết (**BR-01**): xác thực Requisition đã `APPROVED`. |
| 8 | \- | Hệ thống chuyển trạng thái Job thành `OPEN`, cập nhật ngày mở và tự động đồng bộ hiển thị lên Career Portal công khai. |

## **6\. Luồng sự kiện thay thế (Alternative Flows)**

* **A1 – Nhân bản vị trí tuyển dụng (Clone Job \- E4-S1):**  
  * Recruiter chọn một Job đã đóng trước đó và chọn "Nhân bản" (Duplicate). Hệ thống sao chép toàn bộ nội dung mô tả, yêu cầu, tiêu chí AI và câu hỏi sàng lọc sang một bản ghi mới ở trạng thái `DRAFT` (Nháp) với mã Job mới, cho phép chỉnh sửa nhanh.  
* **A2 – Tạm dừng nhận hồ sơ (Pause Job) hoặc Đóng Job thủ công:**  
  * Recruiter chuyển trạng thái Job sang `PAUSED` hoặc `CLOSED`. Hệ thống tự động gỡ tin khỏi Career Portal, ngừng nhận đơn mới nhưng vẫn bảo lưu toàn bộ dữ liệu ứng viên đang trong phễu xử lý.  
* **A3 – Tự động đóng Job khi đủ chỉ tiêu hoặc hết hạn (Auto-close \- BR-07 / AC-11):**  
  * Khi số lượng ứng viên ở cột `HIRED` (Đã tuyển) đạt đủ chỉ tiêu tuyển dụng của Requisition hoặc đến ngày `expired_date`: Hệ thống tự động chuyển Job sang trạng thái `CLOSED`, gỡ tin khỏi Career Portal, gửi email cảnh báo tới Recruiter và hiển thị danh sách các hồ sơ còn đang dang dở ở các vòng trước để nhân sự ra quyết định xử lý.

## **7\. Luồng ngoại lệ (Exception Flows)**

* **E1 – Cố tình mở Job khi chưa có Requisition được duyệt (AC-11):**  
  * Recruiter cố tình nhấn "Đăng tuyển" khi Job chưa được liên kết với một Requisition đã duyệt: Hệ thống chặn thao tác, hiển thị cảnh báo đỏ: *"Không thể mở tuyển dụng. Vị trí này bắt buộc phải gắn với một Đề xuất tuyển dụng đã được Ban lãnh đạo phê duyệt ngân sách."*  
* **E2 – Dịch vụ AI JD Analysis bị lỗi hoặc gián đoạn mạng:**  
  * Tại bước 3, nếu dịch vụ AI không phản hồi: Hệ thống hiển thị thông báo: *"Dịch vụ phân tích AI tạm thời gián đoạn. Bạn có thể tự nhập tiêu chí đánh giá thủ công hoặc thử lại sau."* Hệ thống không bị treo và cho phép Recruiter nhập tay các kỹ năng.

## **8\. Quy tắc nghiệp vụ (Business Rules)**

* **BR-01 & BR-04:** Vị trí tuyển dụng chỉ được phép xuất bản lên Career Portal khi có Requisition ở trạng thái `APPROVED`.  
* **BR-07:** Hệ thống tự động kích hoạt tiến trình đóng Job khi đạt định biên hoặc quá hạn.

# **UC-ATS-04: Quản lý đăng tuyển đa kênh (Multiposting) & Nguồn ứng viên**

* **Mã Use Case:** UC-ATS-04  
* **Tên Use Case:** Quản lý đăng tuyển đa kênh & Nguồn ứng viên  
* **Phân hệ:** Quản trị Nguồn Tuyển dụng (Recruitment Posting Service)  
* **Tác nhân chính:** Recruiter  
* **Tác nhân hỗ trợ:** ATS API Gateway, External Job Boards Adapters, Social Media APIs  
* **Mối quan hệ:** Độc lập (Sử dụng dữ liệu từ Job đã `OPEN`)  
* **Lát triển khai:** Lát 4 (Multiposting & Referral)  
* **Mức độ ưu tiên:** Must Have (M)  
* **Mã FR liên quan:** FR-JP-01, FR-JP-02, FR-JP-03, FR-JP-04, FR-JP-05, FR-JP-06, FR-JP-12, FR-JP-13  
* **User Story liên quan:** E12-S1, E12-S2, E12-S3, E12-S5, AC-13, AC-14, AC-15

## **1\. Mô tả tóm tắt**

Cho phép Recruiter phân phối thông tin tin tuyển dụng từ một vị trí đang mở lên đồng thời nhiều nền tảng tuyển dụng bên ngoài (Job Boards như TopCV, VietnamWorks và Mạng xã hội như LinkedIn, Facebook) chỉ bằng một thao tác; theo dõi trạng thái đăng tuyển độc lập trên từng kênh; hỗ trợ đăng lại kênh lỗi; tự động đồng bộ gỡ tin trên mọi kênh khi Job đóng; và đo lường chính xác hiệu quả thu hút ứng viên của từng nguồn tuyển dụng.

## **2\. Điều kiện tiên quyết (Pre-conditions)**

1. Vị trí tuyển dụng (Job) đang ở trạng thái `OPEN`.  
2. Tài khoản API tích hợp của doanh nghiệp với các đối tác tuyển dụng đã được cấu hình hợp lệ (hoặc đang bật bộ Adapter giả lập trong bản chạy thử PoC).

## **3\. Hậu điều kiện (Post-conditions)**

* **Thành công:** Tin tuyển dụng được đăng tải thành công lên các kênh đã chọn kèm đường link nộp hồ sơ có gắn mã tracking nguồn (UTM Parameters); trạng thái từng kênh hiển thị `PUBLISHED`.  
* **Thất bại:** Kênh lỗi hiển thị trạng thái `FAILED` kèm lý do chi tiết và cung cấp nút "Thử đăng lại" mà không ảnh hưởng đến các kênh đã đăng thành công.

## **4\. Điểm kích hoạt (Trigger)**

Recruiter mở chi tiết một Job đang mở và chọn tab "Kênh tuyển dụng & Đăng đa kênh" (Multiposting).

## **5\. Luồng sự kiện chính (Basic Flow)**

| Bước | Tác nhân (Actor) | Hệ thống (System) |
| :---- | :---- | :---- |
| 1 | Recruiter mở tab "Đăng tuyển đa kênh" của Job. | Hệ thống hiển thị danh sách các kênh tích hợp: Career Portal (mặc định Đã đăng), TopCV, VietnamWorks, LinkedIn, Facebook Jobs. |
| 2 | Recruiter tích chọn các kênh muốn đăng tải (ví dụ: TopCV, LinkedIn) và tùy chỉnh gói đăng tuyển (nếu có). | Hệ thống tự động tạo các đường dẫn nộp hồ sơ chứa tham số UTM nguồn riêng biệt cho từng kênh (ví dụ: `?utm_source=topcv`, `?utm_source=linkedin`). |
| 3 | Recruiter nhấn nút "Đăng tuyển đồng thời" (Publish to Selected Channels). | Hệ thống gửi các yêu cầu bất đồng bộ (Async Requests) thông qua các Adapter kết nối tới từng nền tảng tuyển dụng. |
| 4 | \- | Hệ thống tiếp nhận phản hồi từ từng kênh và cập nhật trạng thái độc lập:- TopCV: `PUBLISHED` (Thành công \- hiển thị link bài đăng ngoài).- LinkedIn: `PUBLISHED` (Thành công). |
| 5 | \- | Hệ thống kích hoạt cơ chế ghi nhận nguồn tự động: Mọi ứng viên nộp qua các đường link này sẽ tự động được hệ thống phân loại đúng `source` trong hồ sơ `Application`. |
| 6 | Recruiter xem bảng thống kê hiệu quả kênh: Số lượt xem, Số hồ sơ nộp, Tỷ lệ vượt qua vòng sàng lọc và Chi phí ước tính trên mỗi hồ sơ theo từng kênh. | Hệ thống biểu diễn trực quan bảng số liệu so sánh hiệu quả giữa các nguồn tuyển dụng. |

## **6\. Luồng sự kiện thay thế (Alternative Flows)**

* **A1 – Tự động gỡ tin khi Job đóng (AC-14):**  
  * Khi Job chuyển sang trạng thái `CLOSED` (do đủ chỉ tiêu hoặc hết hạn), hệ thống tự động phát lệnh thu hồi (Unpublish Request) tới toàn bộ các Job Board đối tác và đánh dấu trạng thái trên các kênh là `UNPUBLISHED`.

## **7\. Luồng ngoại lệ (Exception Flows)**

* **E1 – Đăng tin thất bại trên một kênh cụ thể (AC-13):**  
  * Tại bước 4, kênh TopCV phản hồi lỗi hết hạn gói dịch vụ hoặc mất kết nối: Hệ thống chuyển trạng thái của kênh TopCV sang `FAILED` kèm lý do lỗi rõ ràng, hiển thị nút *"Đăng lại"*; trong khi đó kênh LinkedIn vẫn ở trạng thái `PUBLISHED` bình thường, không bị gián đoạn.

## **8\. Quy tắc nghiệp vụ (Business Rules)**

* Mọi ứng viên nộp hồ sơ vào hệ thống phải được ghi nhận nguồn chính xác và không cho phép sửa đổi trường nguồn gốc để đảm bảo tính khách quan của báo cáo phân tích hiệu quả kênh.

# **UC-ATS-05: Quản lý & Phê duyệt đề xuất tuyển dụng (Job Requisition)**

* **Mã Use Case:** UC-ATS-05  
* **Tên Use Case:** Quản lý & Phê duyệt đề xuất tuyển dụng  
* **Phân hệ:** Quản lý Đề xuất Tuyển dụng (Workflow & Requisition Service)  
* **Tác nhân chính:** Hiring Manager (Người tạo đề xuất), Ban lãnh đạo & C\&B (Người phê duyệt)  
* **Tác nhân hỗ trợ:** ATS API Gateway, Workflow Service, Notification Service  
* **Mối quan hệ:** Bắt buộc (`<<include>>`) bước Phê duyệt Đề xuất Tuyển dụng  
* **Lát triển khai:** Lát 1 (Core Recruitment Pipeline)  
* **Mức độ ưu tiên:** Must Have (M)  
* **Mã FR liên quan:** FR-WF-01, FR-WF-02, FR-WF-03, FR-WF-04, BR-01, BR-04  
* **User Story liên quan:** E3-S1, E3-S2, E3-S3, E3-S4, E3-S5, AC-19, AC-20

## **1\. Mô tả tóm tắt**

Cho phép Hiring Manager (Trưởng bộ phận chuyên môn) khởi tạo đề xuất tuyển dụng nhân sự mới (Job Requisition) để đáp ứng nhu cầu mở rộng hoặc thay thế nhân sự của bộ phận. Đề xuất quy định rõ chức danh, số lượng cần tuyển, lý do tuyển, khung ngân sách lương, ngày cần nhân sự và mô tả sơ bộ. Hệ thống tự động định tuyến luân chuyển phê duyệt đa cấp (Trưởng bộ phận/HR Manager \-\> Ban lãnh đạo & C\&B). Sau khi tất cả các cấp phê duyệt đồng thuận, hệ thống tự động sinh ra một bản ghi Job ở trạng thái APPROVED (Đã duyệt) để Recruiter tiếp nhận triển khai xây dựng JD và đăng tuyển.

## **2\. Điều kiện tiên quyết (Pre-conditions)**

1. Hiring Manager và Ban lãnh đạo & C\&B đã đăng nhập thành công vào hệ thống ATS với tài khoản và vai trò hợp lệ.  
2. Danh mục phòng ban và cấp bậc đã được cấu hình sẵn trong hệ thống.

## **3\. Kết quả sau cùng (Post-conditions)**

* **Thành công:** Đề xuất chuyển trạng thái `APPROVED`; tự động tạo một bản ghi Job gắn mã Requisition tương ứng; gửi thông báo cho Recruiter phụ trách phòng ban đó.  
* **Thất bại:** Đề xuất bị từ chối (`REJECTED`) hoặc yêu cầu bổ sung (`NEED_REVISION`) kèm lý do bắt buộc; gửi thông báo phản hồi lại cho Hiring Manager để chỉnh sửa.

## **4\. Điểm kích hoạt (Trigger)**

Hiring Manager truy cập phân hệ "Đề xuất tuyển dụng" và nhấn nút "Tạo đề xuất mới".

## **5\. Luồng sự kiện chính (Basic Flow)**

| Bước | Tác nhân (Actor) | Hệ thống (System) |
| :---- | :---- | :---- |
| 1 | Hiring Manager chọn "Tạo đề xuất tuyển dụng mới". | Hệ thống hiển thị biểu mẫu Đề xuất Tuyển dụng gồm: Chức danh cần tuyển, Phòng ban (tự động khóa theo phòng ban của HM \- **BR-01**), Cấp bậc, Số lượng định biên cần tuyển, Lý do tuyển dụng (Mở rộng kinh doanh / Thay thế nhân sự nghỉ việc), Khung ngân sách lương (Lương tối thiểu \- Lương tối đa), Ngày dự kiến cần nhân sự và Mô tả yêu cầu sơ bộ. |
| 2 | Hiring Manager điền đầy đủ các thông tin bắt buộc và nhấn nút "Gửi phê duyệt". | Hệ thống kiểm tra dữ liệu hợp lệ (Số lượng \> 0, Lương tối đa \>= Lương tối thiểu, Ngày cần nhân sự \> Ngày hiện tại). |
| 3 | \- | Hệ thống chuyển trạng thái đề xuất sang `PENDING_APPROVAL` (Chờ duyệt), xác định chuỗi cấp phê duyệt được cấu hình cho phòng ban đó (Cấp 1: HR Manager / Trưởng khối; Cấp 2: Ban lãnh đạo / Giám đốc C\&B). |
| 4 | \- | Hệ thống gửi thông báo (Email và In-App Notification) đến người phê duyệt Cấp 1 kèm đường link xem xét chi tiết. |
| 5 | Người phê duyệt Cấp 1 mở chi tiết đề xuất, kiểm tra kế hoạch định biên và nhấn "Phê duyệt Cấp 1". | Hệ thống ghi nhận lịch sử duyệt Cấp 1 và tự động chuyển tiếp thông báo phê duyệt đến Ban lãnh đạo & C\&B (Cấp 2). |
| 6 | Ban lãnh đạo & C\&B kiểm tra quỹ lương và ngân sách năm, sau đó nhấn nút "Phê duyệt Hoàn tất". | Hệ thống cập nhật trạng thái Requisition thành `APPROVED`, lưu lịch sử phê duyệt đầy đủ (Người duyệt, thời điểm, nhận xét). |
| 7 | \- | **Tự động sinh Job (BR-01 / AC-19):** Hệ thống tự động khởi tạo một bản ghi vị trí tuyển dụng mới trong Job DB với trạng thái `APPROVED` (Đã duyệt), kế thừa toàn bộ thông tin từ Requisition. |
| 8 | \- | Hệ thống gửi thông báo thành công cho Hiring Manager và kích hoạt thông báo giao việc tới Recruiter phụ trách phòng ban để bắt đầu quy trình làm Job (**UC-ATS-03**). |

## **6\. Luồng sự kiện thay thế (Alternative Flows)**

* **A1 – Lưu nháp đề xuất (Save Draft \- E3-S1):**  
  * Tại bước 2, Hiring Manager chưa đủ thông tin nên chọn "Lưu nháp". Hệ thống lưu đề xuất ở trạng thái `DRAFT` và chưa kích hoạt quy trình phê duyệt.  
* **A2 – Người duyệt yêu cầu chỉnh sửa, bổ sung thông tin (Need Revision \- AC-20):**  
  * Tại bước 5 hoặc 6, Người duyệt nhận thấy ngân sách chưa hợp lý nên nhấn nút "Yêu cầu bổ sung" và nhập lý do: *"Vui lòng giảm khung lương tối đa về mức 25 triệu theo chính sách"*.  
  * Hệ thống chuyển trạng thái đề xuất về `NEED_REVISION`, gửi thông báo kèm lý do chi tiết cho Hiring Manager để sửa lại và gửi duyệt lại.  
* **A3 – Người duyệt từ chối đề xuất (Reject Requisition \- AC-20):**  
  * Người duyệt bấm "Từ chối" và bắt buộc nhập lý do từ chối (ví dụ: *"Bộ phận đã hết định biên nhân sự quý 4"*).  
  * Hệ thống chuyển trạng thái thành `REJECTED`, chấm dứt quy trình duyệt và gửi thông báo giải thích cho Hiring Manager.

## **7\. Luồng ngoại lệ (Exception Flows)**

* **E1 – Xung đột quyền phê duyệt (Kiểm soát gian lận nội bộ):**  
  * Nếu Hiring Manager đồng thời nắm quyền phê duyệt cấp trên: Hệ thống chặn không cho phép tài khoản tự phê duyệt đề xuất do chính mình tạo ra, bắt buộc định tuyến sang một cấp quản lý ngang hàng hoặc cấp cao hơn để đảm bảo tính khách quan.

## **8\. Quy tắc nghiệp vụ (Business Rules)**

* **BR-01 & BR-04:** Requisition phải được phê duyệt đầy đủ qua tất cả các cấp cấu hình trước khi Job có thể mở tuyển dụng.  
* **Quy tắc phân quyền:** Hiring Manager chỉ được tạo và theo dõi các đề xuất thuộc phòng ban do mình quản lý (**BR-01**).

# **UC-ATS-06: Vận hành quy trình tuyển dụng (Kanban) & Sàng lọc AI**

* **Mã Use Case:** UC-ATS-06  
* **Tên Use Case:** Vận hành quy trình tuyển dụng (Kanban) & Sàng lọc AI  
* **Phân hệ:** Quản trị Quy trình Tuyển dụng (Workflow & AI Matching Service)  
* **Tác nhân chính:** Recruiter, Hiring Manager  
* **Tác nhân hỗ trợ:** Matching Engine, LLM AI Service, Notification Service  
* **Mối quan hệ:** Điểm mở rộng (`<<extend>>`) cho tính năng Nhập phiếu đánh giá Scorecard (**UC-ATS-07**)  
* **Lát triển khai:** Lát 1 (Kanban Workflow) & Lát 2 (AI Screening & Matching)  
* **Mức độ ưu tiên:** Must Have (M)  
* **Mã FR liên quan:** FR-WF-10, FR-WF-11, FR-WF-12, FR-WF-13, FR-WF-14, FR-WF-15, FR-WF-16, FR-WF-17, FR-AI-01, FR-AI-02, FR-AI-03, FR-AI-05, FR-AI-10, FR-AI-12, BR-02, BR-03, BR-08, BR-09  
* **User Story liên quan:** E6-S1, E6-S2, E6-S3, E6-S4, E6-S5, E6-S6, E6-S7, E9-S1, E9-S2, E9-S3, AC-21, AC-22, AC-23, AC-29, AC-30, AC-31

## **1\. Mô tả tóm tắt**

Cung cấp giao diện bảng Kanban trực quan đại diện cho toàn bộ phễu tuyển dụng của từng vị trí công việc (Mới nộp \-\> Sàng lọc CV \-\> Phỏng vấn vòng 1 \-\> Phỏng vấn vòng 2 \-\> Offer \-\> Đã tuyển / Từ chối). Hỗ trợ kéo-thả hoặc bấm nút để chuyển trạng thái ứng viên giữa các vòng; tích hợp các tính năng AI thông minh (hiển thị điểm tương đồng Match Score 0-100, tóm tắt Candidate Summary nêu điểm mạnh/điểm yếu so với JD, gợi ý từ chối theo luật nhưng không tự ý quyết định \- BR-03, BR-08); kiểm soát tính hợp lệ của quy trình (chống nhảy cóc trạng thái \- BR-03); bắt buộc nhập lý do từ chối chuẩn hóa (BR-09); cảnh báo SLA khi hồ sơ nằm quá hạn ở một cột; và tự động kích hoạt gửi email thông báo tương ứng cho ứng viên.

## **2\. Điều kiện tiên quyết (Pre-conditions)**

1. Recruiter hoặc Hiring Manager đã đăng nhập ATS và có quyền truy cập vào Job tương ứng.  
2. Vị trí tuyển dụng đã có hồ sơ ứng viên nộp vào.

## **3\. Kết quả sau cùng (Post-conditions)**

* **Thành công:** Thẻ ứng viên được cập nhật cột trạng thái mới; lịch sử chuyển vòng được ghi vết đầy đủ vào bảng `application_status_history`; thông báo tự động được gửi tới ứng viên nếu có cấu hình; điểm và tóm tắt AI hiển thị minh bạch.  
* **Thất bại:** Hệ thống chặn chuyển vòng nếu sai quy trình hoặc thiếu lý do từ chối bắt buộc.

## **4\. Điểm kích hoạt (Trigger)**

Người dùng truy cập vào một Job cụ thể và chọn chế độ xem "Bảng quy trình Kanban" (Kanban Pipeline).

## **5\. Luồng sự kiện chính (Basic Flow)**

| Bước | Tác nhân (Actor) | Hệ thống (System) |
| :---- | :---- | :---- |
| 1 | Recruiter mở giao diện Kanban của một vị trí tuyển dụng. | Hệ thống hiển thị bảng Kanban gồm các cột quy trình tương ứng với Job: `Mới nộp (New)`, `Sàng lọc (Screening)`, `Phỏng vấn Vòng 1 (Interview 1)`, `Phỏng vấn Vòng 2 (Interview 2)`, `Offer`, `Đã tuyển (Hired)`, và `Từ chối (Rejected)`. |
| 2 | \- | Trên mỗi thẻ ứng viên (Candidate Card), hệ thống hiển thị: Họ tên, Vị trí hiện tại, Điểm tương đồng AI (**Match Score** 0 \- 100), Huy hiệu kỹ năng nổi bật, Nhãn cảnh báo SLA (nếu hồ sơ tồn đọng \> 3 ngày làm việc ở vòng Sàng lọc). |
| 3 | Recruiter nhấp vào một thẻ ứng viên để xem nhanh (Quick View). | Hệ thống mở thanh trượt (Drawer) hiển thị bản xem trước CV (PDF Preview), bảng điểm chi tiết Match Score (Kỹ năng bắt buộc đạt x%, Kinh nghiệm đạt y%), và bản tóm tắt tự động (**Candidate Summary**) do LLM AI sinh ra gắn nhãn `[AI Generated]` nêu rõ các điểm mạnh và khoảng trống năng lực (Skill Gaps). |
| 4 | Recruiter kéo thẻ ứng viên từ cột Mới nộp sang cột Sàng lọc (hoặc nhấn nút "Chuyển vòng"). | Hệ thống kiểm tra quy tắc chuyển trạng thái hợp lệ (**BR-03 / AC-22**). Bước chuyển được xác nhận hợp lệ. |
| 5 | \- | Hệ thống cập nhật trạng thái `Application` trong cơ sở dữ liệu, ghi bản ghi lịch sử `application_status_history`: `{ application_id, from_stage: 'NEW', to_stage: 'SCREENING', changed_by, timestamp }`. |
| 6 | Sau khi xem xét kỹ, Recruiter quyết định ứng viên đạt yêu cầu sàng lọc và kéo thẻ sang cột Phỏng vấn Vòng 1\. | Hệ thống ghi nhận trạng thái mới và kích hoạt hiển thị tùy chọn "Đặt lịch phỏng vấn" (kích hoạt **UC-ATS-07**). |

## **6\. Luồng sự kiện thay thế (Alternative Flows)**

* **A1 – Từ chối ứng viên (Reject Candidate \- BR-09 / AC-21):**  
  * Tại bước 4 hoặc 6, Recruiter kéo thẻ ứng viên vào cột `Từ chối` (Rejected) hoặc bấm nút "Từ chối".  
  * Hệ thống mở modal bắt buộc:  
    1. Yêu cầu chọn một Lý do từ chối từ danh mục cấu hình (ví dụ: *"Kinh nghiệm thực tế chưa đáp ứng yêu cầu vị trí"*, *"Mức lương kỳ vọng vượt khung ngân sách"*).  
    2. Cung cấp ô nhập ghi chú nội bộ chi tiết (tuỳ chọn).  
    3. Hộp kiểm: *"Gửi email thông báo từ chối cho ứng viên theo mẫu chuẩn"* (mặc định được tích chọn).  
  * Recruiter chọn lý do và nhấn "Xác nhận từ chối". Hệ thống chuyển trạng thái sang `REJECTED`, lưu lý do và kích hoạt gửi email cảm ơn/từ chối lịch sự đến ứng viên.  
* **A2 – Thao tác hàng loạt (Bulk Actions \- E6-S5):**  
  * Recruiter tích chọn nhiều thẻ ứng viên cùng lúc tại cột Sàng lọc và chọn thao tác: "Chuyển sang Phỏng vấn" hoặc "Từ chối hàng loạt". Hệ thống áp dụng thao tác đồng thời cho toàn bộ danh sách đã chọn và liệt kê danh sách lỗi (nếu có hồ sơ vi phạm quy trình).  
* **A3 – Đánh giá lại hoặc tính lại điểm AI (Recalculate AI Score):**  
  * Khi JD có cập nhật phiên bản tiêu chí mới, Recruiter nhấn "Tính lại điểm Match Score". Hệ thống gọi Matching Engine tính lại điểm dựa trên bộ tiêu chí mới.

## **7\. Luồng ngoại lệ (Exception Flows)**

* **E1 – Chuyển trạng thái sai quy trình (Nhảy cóc trạng thái \- BR-03 / AC-22):**  
  * Recruiter cố tình kéo một thẻ ứng viên từ cột `Mới nộp` hoặc `Sàng lọc` nhảy thẳng sang cột `Offer` khi chưa qua các vòng Phỏng vấn bắt buộc đã cấu hình: Hệ thống lập tức trả thẻ về cột ban đầu và hiển thị cảnh báo đỏ: *"Vi phạm quy trình tuyển dụng: Ứng viên bắt buộc phải trải qua vòng Phỏng vấn trước khi có thể tạo Offer."*  
* **E2 – Cố tình từ chối mà không chọn lý do (AC-21):**  
  * Người dùng bấm nút xác nhận từ chối nhưng không chọn lý do trong danh mục: Hệ thống chặn thao tác, viền đỏ ô danh mục lý do và yêu cầu bắt buộc chọn một lý do hợp lệ.  
* **E3 – Dịch vụ AI gặp sự cố (AC-33):**  
  * Khi LLM AI Service bị gián đoạn kết nối, thẻ ứng viên hiển thị huy hiệu `[Điểm AI: Đang chờ...]`. Toàn bộ thao tác kéo-thả, xem CV và chuyển vòng phỏng vấn của Recruiter vẫn vận hành hoàn toàn bình thường, không bị chặn gián đoạn.

## **8\. Quy tắc nghiệp vụ (Business Rules)**

* **BR-03 (Human-in-the-loop):** AI chỉ đóng vai trò trợ lý cung cấp số liệu và tóm tắt; tuyệt đối không có cơ chế AI tự động loại bỏ hay tự ý chuyển vòng ứng viên. Quyết định hoàn toàn thuộc về nhân sự.  
* **BR-02 & NFR-07 (Công bằng AI):** Điểm Match Score tuyệt đối không được dựa vào thông tin nhạy cảm (giới tính, độ tuổi, hình ảnh, tình trạng hôn nhân).  
* **BR-09 (Bắt buộc lý do từ chối):** 100% hồ sơ chuyển sang trạng thái Rejected phải có mã lý do từ chối hợp lệ để phục vụ báo cáo phân tích nguyên nhân rớt tuyển dụng.

# **UC-ATS-07: Đặt lịch phỏng vấn & Nhập Scorecard**

* **Mã Use Case:** UC-ATS-07  
* **Tên Use Case:** Đặt lịch phỏng vấn & Nhập Scorecard  
* **Phân hệ:** Quản lý Phỏng vấn (Interview Service)  
* **Tác nhân chính:** Recruiter (Người lên lịch), Hiring Manager & Interviewer (Người phỏng vấn)  
* **Tác nhân hỗ trợ:** ATS API Gateway, Calendar Integration (Google/Zoom), LLM AI Service (Question Generator), Notification Service  
* **Mối quan hệ:** Mở rộng (`<<extend>>`) từ Kanban tại các cột Phỏng vấn  
* **Lát triển khai:** Lát 3 (Interview & Scoring)  
* **Mức độ ưu tiên:** Must Have (M)  
* **Mã FR liên quan:** FR-INT-01, FR-INT-02, FR-INT-03, FR-INT-04, FR-INT-05, FR-INT-06, FR-INT-07, FR-INT-08, FR-AI-11  
* **User Story liên quan:** E10-S1, E10-S2, E10-S3, E10-S4, E10-S5, E10-S6, E10-S7, AC-26, AC-27, AC-28, AC-32

## **1\. Mô tả tóm tắt**

Hỗ trợ Recruiter thiết lập lịch phỏng vấn cho ứng viên tại các vòng tuyển dụng: lựa chọn ngày giờ, thời lượng, hình thức (Trực tiếp tại văn phòng hoặc Trực tuyến qua Video call), phân công người phỏng vấn (Interviewer/HM); hệ thống tự động kiểm tra trùng lịch; tự động tạo phòng họp trực tuyến (Google Meet/Zoom) và gửi lời mời lịch (kèm file iCalendar .ics) cho các bên. Cung cấp giao diện cho Người phỏng vấn xem bộ câu hỏi gợi ý thông minh từ AI (Interview Question Generator) theo khoảng trống năng lực giữa CV và JD; nhập phiếu đánh giá phỏng vấn số hóa chuẩn hóa (Scorecard) theo từng tiêu chí; và thực hiện khóa phiếu đánh giá sau khi gửi để bảo đảm tính khách quan, độc lập.

## **2\. Điều kiện tiên quyết (Pre-conditions)**

1. Thẻ ứng viên đang ở một trong các cột Phỏng vấn trên bảng Kanban.  
2. Danh sách người phỏng vấn đã có tài khoản hoạt động trong hệ thống.

## **3\. Kết quả sau cùng (Post-conditions)**

* **Thành công:**  
  1. Bản ghi lịch phỏng vấn `interview_schedule` được tạo ở trạng thái `SCHEDULED`.  
  2. Lời mời lịch kèm đường dẫn phòng họp trực tuyến được gửi đồng bộ tới email của Ứng viên và Hội đồng phỏng vấn.  
  3. Phiếu đánh giá Scorecard được khởi tạo gắn với từng người phỏng vấn; sau khi chấm điểm, phiếu được khóa bảo mật và điểm tổng hợp được hiển thị cho Recruiter.  
* **Thất bại:** Hệ thống cảnh báo trùng lịch để Recruiter chọn khung giờ khác hoặc xử lý đổi lịch kịp thời.

## **4\. Điểm kích hoạt (Trigger)**

Recruiter nhấn nút "Đặt lịch phỏng vấn" trên thẻ ứng viên tại bảng Kanban.

## **5\. Luồng sự kiện chính (Basic Flow)**

| Bước | Tác nhân (Actor) | Hệ thống (System) |
| :---- | :---- | :---- |
| 1 | Recruiter nhấp "Đặt lịch phỏng vấn" tại thẻ ứng viên. | Hệ thống hiển thị biểu mẫu Đặt lịch phỏng vấn gồm: Vòng phỏng vấn (Vòng 1 / Vòng 2), Hình thức (Online qua Video Call / Offline tại văn phòng), Thời gian bắt đầu, Thời lượng (30/45/60 phút), Địa điểm phòng họp hoặc nền tảng họp trực tuyến, và danh sách chọn Người phỏng vấn. |
| 2 | Recruiter chọn Người phỏng vấn (Hiring Manager và chuyên viên kỹ thuật), chọn ngày giờ và hình thức Online. | Hệ thống truy vấn lịch làm việc của các thành viên được chọn để kiểm tra xung đột lịch (**AC-26**). |
| 3 | \- | Hệ thống xác nhận không có xung đột lịch (hoặc hiển thị cảnh báo nếu có người bận). |
| 4 | Recruiter kiểm tra nội dung thư mời và bấm nút "Gửi lời mời lịch phỏng vấn". | Hệ thống tự động gọi API dịch vụ Video Call (Google Meet / Zoom hoặc Mock API) để sinh đường dẫn phòng họp trực tuyến độc nhất. |
| 5 | \- | Hệ thống lưu bản ghi `interview_schedule`, tự động gửi email thông báo kèm tệp đính kèm lịch `.ics` cho Ứng viên và gửi lời mời lịch nội bộ cho Hội đồng phỏng vấn (**AC-27**). |
| 6 | Đến giờ phỏng vấn, Interviewer truy cập vào lịch phỏng vấn trên ATS Portal. | Hệ thống hiển thị giao diện Phỏng vấn gồm: Hồ sơ tóm tắt ứng viên, bản CV gốc, và danh sách **Câu hỏi phỏng vấn gợi ý từ AI (AC-32)** được phân nhóm theo Kỹ thuật, Kinh nghiệm và Hành vi, nhắm trực diện vào các kỹ năng còn thiếu của ứng viên. |
| 7 | Sau khi hoàn thành buổi phỏng vấn, Interviewer mở phiếu đánh giá Scorecard số hóa. | Hệ thống hiển thị các tiêu chí đánh giá chuẩn hóa theo vị trí tuyển dụng (Kiến thức chuyên môn, Kỹ năng giải quyết vấn đề, Kỹ năng giao tiếp, Độ phù hợp văn hóa) theo thang điểm 1 \- 5\. |
| 8 | Interviewer nhập điểm cho từng tiêu chí, nhập nhận xét ưu/nhược điểm chi tiết, chọn kết luận chung (RECOMMEND\_HIRE / REJECT / HOLD), và nhấn "Nộp phiếu đánh giá". | Hệ thống lưu phiếu đánh giá vào bảng `interview_evaluations`. |
| 9 | \- | **Khóa phiếu đánh giá (AC-28):** Hệ thống khóa ngay lập tức phiếu đánh giá đã nộp, chuyển trạng thái sang `SUBMITTED`, không cho phép Interviewer tự ý sửa điểm để bảo đảm tính độc lập khách quan giữa các giám khảo. |
| 10 | \- | Hệ thống tổng hợp điểm trung bình của toàn hội đồng, hiển thị bảng tổng hợp điểm (Evaluation Summary) trong hồ sơ ứng viên và gửi thông báo hoàn tất đánh giá cho Recruiter. |

## **6\. Luồng sự kiện thay thế (Alternative Flows)**

* **A1 – Đổi lịch hoặc Hủy lịch phỏng vấn (Reschedule / Cancel \- E10-S4):**  
  * Ứng viên hoặc người phỏng vấn bận đột xuất: Recruiter mở chi tiết lịch phỏng vấn, chọn "Đổi lịch" (hoặc "Hủy lịch"), chọn thời gian mới và nhập lý do.  
  * Hệ thống cập nhật trạng thái lịch, tự động phát email thông báo cập nhật lịch mới (kèm file `.ics` hủy/đổi) cho toàn bộ các bên liên quan.  
* **A2 – Tự động nhắc lịch phỏng vấn (SLA Reminder \- E7-S5):**  
  * Hệ thống chạy tác vụ ngầm tự động quét lịch: gửi email nhắc nhở tự động cho ứng viên và người phỏng vấn trước 24 giờ và trước 2 giờ so với thời điểm diễn ra buổi phỏng vấn.

## **7\. Luồng ngoại lệ (Exception Flows)**

* **E1 – Cảnh báo xung đột lịch phỏng vấn (AC-26):**  
  * Tại bước 2, nếu một trong các Interviewer đã có lịch phỏng vấn khác trùng khung giờ: Hệ thống hiển thị banner màu vàng cảnh báo: *"Người phỏng vấn \[Tên\] đã có lịch họp khác vào lúc 14:30 \- 15:30. Bạn có muốn chọn khung giờ khác không?"* Recruiter có thể chọn đổi giờ hoặc xác nhận tiếp tục nếu chắc chắn.  
* **E2 – Yêu cầu mở khóa phiếu đánh giá đã nộp (AC-28):**  
  * Interviewer lỡ chấm nhầm điểm và muốn sửa lại sau khi đã nộp: Interviewer không thể tự sửa. Bắt buộc phải liên hệ Recruiter hoặc Admin; Recruiter có quyền nhấn nút "Mở khóa Scorecard", hệ thống yêu cầu nhập lý do mở khóa và ghi vết hành động này vào Audit Log trước khi cho phép Interviewer nộp lại điểm.

## **8\. Quy tắc nghiệp vụ (Business Rules)**

* **Khách quan trong đánh giá:** Điểm đánh giá của từng Interviewer được bảo mật độc lập cho đến khi tất cả các thành viên trong hội đồng nộp đủ phiếu đánh giá, tránh việc người chấm sau bị ảnh hưởng bởi nhận định của người chấm trước.

# **UC-ATS-08: Quản lý Offer**

* **Mã Use Case:** UC-ATS-08  
* **Tên Use Case:** Quản lý Offer  
* **Phân hệ:** Quản trị Thư mời Nhận việc (Offer Service)  
* **Tác nhân chính:** Recruiter, Ban lãnh đạo & C\&B  
* **Tác nhân hỗ trợ:** ATS API Gateway, Candidate Service, Notification Service  
* **Mối quan hệ:** Bắt buộc (`<<include>>`) bước Phê duyệt đãi ngộ Offer của Ban lãnh đạo & C\&B  
* **Lát triển khai:** Lát 3 (Offer Management & Approvals)  
* **Mức độ ưu tiên:** Must Have (M)  
* **Mã FR liên quan:** FR-OFF-01, FR-OFF-02, FR-OFF-03, FR-OFF-04, FR-OFF-05, FR-OFF-06, FR-OFF-07, BR-04  
* **User Story liên quan:** E11-S1, E11-S2, E11-S3, E11-S4, E11-S5, E11-S6, AC-35, AC-36, AC-37

## **1\. Mô tả tóm tắt**

Cho phép Recruiter tạo lập thư mời nhận việc (Offer Letter) từ các mẫu chuẩn hóa của công ty sau khi ứng viên vượt qua các vòng phỏng vấn; tự động điền các thông tin của ứng viên và vị trí tuyển dụng; tự động kiểm tra và cảnh báo nếu mức lương đề xuất vượt quá khung ngân sách đã duyệt trong Requisition (AC-35); gửi luân chuyển đề xuất Offer lên Ban lãnh đạo & C\&B để thẩm định và phê duyệt trực tuyến (**BR-04**); sau khi được phê duyệt, hệ thống tự động gửi email chứa đường dẫn bảo mật để ứng viên xem chi tiết và phản hồi Offer trực tuyến (Chấp nhận / Từ chối / Đề xuất thương lượng); tự động xử lý trạng thái khi Offer quá hạn (mặc định sau 3 ngày làm việc); và quản lý lịch sử các phiên bản Offer qua các vòng thương lượng.

## **2\. Điều kiện tiên quyết (Pre-conditions)**

1. Ứng viên đã hoàn thành và đạt kết quả đánh giá ở vòng phỏng vấn cuối cùng; thẻ ứng viên nằm tại cột `Offer` trên bảng Kanban.  
2. Recruiter và Ban lãnh đạo & C\&B có tài khoản hợp lệ trong hệ thống.

## **3\. Kết quả sau cùng (Post-conditions)**

* **Thành công:** Offer Letter được phê duyệt chính thức và gửi tới ứng viên; ứng viên truy cập link phản hồi chấp nhận Offer; hệ thống ghi nhận thời điểm chấp thuận và chuyển trạng thái sang sẵn sàng tiếp nhận (**UC-ATS-09**).  
* **Thất bại:** Offer bị lãnh đạo từ chối hoặc ứng viên từ chối Offer / Offer quá hạn phản hồi.

## **4\. Điểm kích hoạt (Trigger)**

Recruiter mở chi tiết thẻ ứng viên tại cột Offer và nhấn nút "Tạo Offer Letter".

## **5\. Luồng sự kiện chính (Basic Flow)**

| Bước | Tác nhân (Actor) | Hệ thống (System) |
| :---- | :---- | :---- |
| 1 | Recruiter nhấn "Tạo Offer Letter" trên thẻ ứng viên. | Hệ thống hiển thị biểu mẫu Tạo Offer: Tự động nạp thông tin Họ tên ứng viên, Chức danh, Phòng ban; hiển thị các trường nhập liệu: Mức lương cơ bản, Phụ cấp, Thưởng cam kết, Thời gian thử việc, Tỷ lệ lương thử việc, Ngày bắt đầu làm việc (Start Date), và Hạn phản hồi Offer (mặc định 3 ngày làm việc). |
| 2 | Recruiter chọn Mẫu thư mời (Template theo cấp bậc) và điền các thông số đãi ngộ. | Hệ thống tự động đối soát mức lương đề xuất với khung ngân sách lương của Requisition tương ứng. |
| 3 | \- | Mức lương nằm hoàn toàn trong khung ngân sách cho phép. Hệ thống tạo bản xem trước Offer Letter (Preview PDF) với đầy đủ các biến động được điền chính xác. |
| 4 | Recruiter kiểm tra bản xem trước và nhấn nút "Trình duyệt Offer". | Hệ thống lưu bản ghi `offer` ở trạng thái `PENDING_APPROVAL`, phiên bản `v1.0` và tự động gửi thông báo phê duyệt tới Ban lãnh đạo & C\&B. |
| 5 | Ban lãnh đạo & C\&B mở chi tiết Offer, xem xét cơ cấu thu nhập và nhấn nút "Phê duyệt Offer". | Hệ thống cập nhật trạng thái Offer sang `APPROVED`, ghi nhận dấu thời gian duyệt và tạo chữ ký điện tử / mã xác thực của cấp duyệt. |
| 6 | \- | **Gửi Offer cho ứng viên (BR-04 / AC-36):** Hệ thống kích hoạt Notification Service gửi email thư mời nhận việc chính thức tới ứng viên, chứa tệp Offer đính kèm và một Đường link phản hồi Offer bảo mật (Secret Action Link). |
| 7 | Ứng viên mở email, nhấp vào liên kết phản hồi bảo mật và xem toàn bộ điều khoản thư mời trên giao diện web. | Hệ thống ghi nhận sự kiện ứng viên đã mở xem Offer (Offer Viewed Timestamp). |
| 8 | Ứng viên tích chọn cam kết và nhấn nút "Chấp nhận Thư mời Nhận việc" (Accept Offer). | Hệ thống ghi nhận trạng thái Offer là `ACCEPTED`, lưu vết thời điểm, phương thức và địa chỉ IP của ứng viên (**AC-36**). |
| 9 | \- | Hệ thống tự động chuyển thẻ ứng viên sang cột `Đã tuyển (Hired)` trên bảng Kanban, đồng thời gửi email chúc mừng cho ứng viên và thông báo thành công tới Recruiter, Hiring Manager. |
| 10 | \- | Hệ thống tự động kích hoạt luồng Chuẩn bị nhận việc (**UC-ATS-09**). |

## **6\. Luồng sự kiện thay thế (Alternative Flows)**

* **A1 – Cảnh báo mức lương vượt khung ngân sách (AC-35):**  
  * Tại bước 2, Recruiter nhập mức lương 35 triệu/tháng trong khi khung ngân sách của Job tối đa là 30 triệu:  
    1. Hệ thống hiển thị banner cảnh báo màu cam: *"Mức lương đề xuất vượt quá khung ngân sách tối đa đã duyệt (30.000.000 VNĐ). Đề xuất này bắt buộc phải có sự phê duyệt đặc biệt của Tổng Giám đốc / Giám đốc Nhân sự."*  
    2. Hệ thống tự động bổ sung thêm cấp duyệt đặc biệt vào chuỗi phê duyệt trước khi cho phép trình duyệt.  
* **A2 – Thương lượng lại Offer (Offer Revision / Negotiation \- E11-S6):**  
  * Ứng viên mong muốn điều chỉnh ngày nhận việc hoặc mức phụ cấp: Recruiter mở Offer, chọn "Tạo phiên bản điều chỉnh" (Create New Revision).  
  * Hệ thống khởi tạo bản ghi Offer mới với phiên bản `v2.0` (giữ nguyên toàn bộ lịch sử bản v1.0 để đối chiếu) và gửi lại vào chuỗi phê duyệt.  
* **A3 – Offer quá hạn phản hồi (Expired Offer \- AC-37):**  
  * Sau 3 ngày làm việc kể từ lúc gửi link, ứng viên không thực hiện phản hồi: Hệ thống tự động chuyển trạng thái Offer sang `EXPIRED` (Hết hạn), vô hiệu hóa link phản hồi và gửi cảnh báo tới Recruiter để liên hệ trực tiếp xử lý.  
* **A4 – Ứng viên từ chối Offer (Decline Offer):**  
  * Ứng viên nhấp "Từ chối Offer" và nhập lý do (ví dụ: *"Đã nhận được offer khác phù hợp hơn"*). Hệ thống chuyển trạng thái sang `DECLINED`, thông báo cho Recruiter và đề xuất xem xét các ứng viên tiềm năng khác còn lại trong vòng phỏng vấn.

## **7\. Luồng ngoại lệ (Exception Flows)**

* **E1 – Cố tình gửi Offer khi chưa được Ban lãnh đạo phê duyệt (BR-04):**  
  * Hệ thống kiên quyết không tạo link phản hồi và không gửi email Offer nếu trạng thái phê duyệt chưa phải là `APPROVED`. Nút phát hành Offer bị vô hiệu hóa hoàn toàn đối với tài khoản Recruiter.

## **8\. Quy tắc nghiệp vụ (Business Rules)**

* **BR-04 (Bắt buộc phê duyệt Offer):** 100% Offer Letter trước khi gửi cho ứng viên bắt buộc phải có bản ghi phê duyệt hợp lệ của Ban lãnh đạo & C\&B.  
* **SLA hiệu lực Offer:** Thời hạn phản hồi mặc định là 3 ngày làm việc (trừ thứ Bảy, Chủ nhật và ngày lễ) nếu Recruiter không cấu hình ngày cụ thể khác.

# **UC-ATS-09: Quản lý Pre-boarding, Onboarding & Đồng bộ HRMS**

* **Mã Use Case:** UC-ATS-09  
* **Tên Use Case:** Quản lý Pre-boarding, Onboarding & Đồng bộ HRMS  
* **Phân hệ:** Quản trị Hội nhập & Tích hợp Nhân sự (Pre-Onboarding & HRMS Integration)  
* **Tác nhân chính:** Recruiter, Ban lãnh đạo & C\&B, Ứng viên trúng tuyển  
* **Tác nhân hỗ trợ:** ATS API Gateway, HRMS Integration Adapter, Notification Service  
* **Mối quan hệ:** Tiếp nối trực tiếp sau khi ứng viên chấp nhận Offer (**UC-ATS-08**)  
* **Lát triển khai:** Lát 3 (HRMS Sync) & Lát 4 (Pre-boarding & Checklist)  
* **Mức độ ưu tiên:** Must Have (M)  
* **Mã FR liên quan:** FR-OFF-08, FR-ONB-01, FR-ONB-02, FR-ONB-03, FR-ONB-04, FR-ONB-05, FR-ONB-06, FR-WF-22, BR-02  
* **User Story liên quan:** E11-S7, E13-S1, E13-S2, E13-S3, E13-S4, E13-S5, AC-38, AC-39

## **1\. Mô tả tóm tắt**

Sau khi ứng viên chính thức chấp nhận Offer, hệ thống tự động khởi tạo luồng chuẩn bị nhận việc (Pre-boarding): tự động gửi email chứa liên kết bảo mật để nhân viên mới tải lên hồ sơ nhân sự (CCCD/Hộ chiếu, bằng cấp chứng chỉ, thông tin tài khoản ngân hàng nhận lương, mã số thuế cá nhân); cung cấp gói tài liệu hướng dẫn Onboarding chi tiết giới thiệu về ngày đầu làm việc, quy chế công ty, và thông tin giới thiệu Quản lý trực tiếp (Manager) cùng Người đồng hành hỗ trợ (Buddy) sẽ dẫn dắt trong giai đoạn thử việc; cho phép Recruiter / C\&B kiểm duyệt tính hợp lệ của hồ sơ; phân công danh mục công việc chuẩn bị (Checklist) cho các bộ phận liên quan (IT cấp máy tính, Hành chính cấp thẻ/chỗ ngồi); mã hóa toàn bộ dữ liệu nhạy cảm và tự động đồng bộ đầy đủ hồ sơ nhân sự chính thức sang hệ thống Quản lý Nhân sự tổng thể (HRMS) của doanh nghiệp.

## **2\. Điều kiện tiên quyết (Pre-conditions)**

1. Ứng viên đã có Offer ở trạng thái `ACCEPTED` (Đã chấp nhận).  
2. Kết nối API giữa ATS và hệ thống HRMS doanh nghiệp đã được thiết lập và thông suốt (hoặc bật HRMS Mock trong bản PoC).

## **3\. Kết quả sau cùng (Post-conditions)**

* **Thành công:**  
  1. Hồ sơ giấy tờ Pre-boarding của nhân sự được tải lên đầy đủ, kiểm duyệt đạt yêu cầu.  
  2. Nhân sự mới nắm rõ thông tin ngày đầu đi làm, văn hóa, danh tính Manager và Buddy đồng hành.  
  3. Dữ liệu nhân sự được mã hóa và đồng bộ thành công sang HRMS, tạo mới bản ghi nhân viên với mã số nhân viên chính thức (`employee_id`).  
  4. Trạng thái ứng viên trên ATS chuyển thành `READY_FOR_ONBOARDING`.  
* **Thất bại:** Hệ thống lưu lại hàng đợi lỗi nếu kết nối HRMS gián đoạn và cung cấp nút "Đồng bộ lại" cho nhân sự thao tác.

## **4\. Điểm kích hoạt (Trigger)**

Ứng viên nhấn nút "Chấp nhận Offer" tại bước 8 của UC-ATS-08.

## **5\. Luồng sự kiện chính (Basic Flow)**

| Bước | Tác nhân (Actor) | Hệ thống (System) |
| :---- | :---- | :---- |
| 1 | Ứng viên chấp nhận Offer thành công. | Hệ thống tự động khởi tạo gói hồ sơ Pre-boarding, sinh đường dẫn tải giấy tờ bảo mật (Personal Pre-boarding Portal) và gửi email hướng dẫn cho ứng viên mới. |
| 2 | \- | **Gửi tài liệu Onboarding & Giới thiệu Manager / Buddy:** Trong email và trang Portal tiếp nhận, hệ thống tự động hiển thị Gói thông tin Chào mừng (Welcome Kit):- Thông tin ngày đầu làm việc: Thời gian, địa điểm, trang phục quy định.- Danh mục giấy tờ gốc cần mang theo đối chiếu.- **Thông tin Người quản lý (Manager):** Họ tên, chức danh, email và lời chào mừng từ Trưởng bộ phận.- **Thông tin Người đồng hành (Buddy):** Họ tên, hình ảnh, liên hệ của người đồng nghiệp được phân công hỗ trợ hội nhập trong tuần đầu tiên. |
| 3 | Ứng viên truy cập cổng bảo mật, tải lên các tệp tài liệu số hóa: Ảnh chụp 2 mặt CCCD, Bằng cấp đại học/chứng chỉ chuyên môn, Thông tin Số tài khoản ngân hàng, Mã số thuế cá nhân. | Hệ thống kiểm tra tệp tải lên (ảnh rõ nét, file PDF hợp lệ) và lưu trữ bảo mật vào kho dữ liệu tạm Pre-boarding. |
| 4 | Ứng viên nhấn nút "Gửi hồ sơ nhận việc". | Hệ thống chuyển trạng thái hồ sơ sang `DOCS_SUBMITTED` và thông báo cho Recruiter / C\&B phụ trách. |
| 5 | Recruiter / C\&B mở giao diện kiểm duyệt hồ sơ nhân sự, đối soát các thông tin giấy tờ ứng viên đã gửi. | Hệ thống hiển thị giao diện đối soát song song (Side-by-side verification). |
| 6 | Recruiter xác nhận toàn bộ hồ sơ đạt yêu cầu và nhấn nút "Xác nhận duyệt hồ sơ & Đồng bộ HRMS". | Hệ thống kích hoạt module bảo mật: Thực hiện mã hóa (AES-256) các trường dữ liệu định danh cá nhân nhạy cảm (Số CCCD, Số tài khoản ngân hàng, Mức lương). |
| 7 | \- | **Đồng bộ sang HRMS (AC-38):** Hệ thống đóng gói Payload chuẩn (JSON) gọi API sang hệ thống HRMS để khởi tạo hồ sơ nhân viên mới (`new_employee_record`). |
| 8 | \- | Hệ thống HRMS phản hồi mã `HTTP 201 Created` kèm Mã định danh nhân viên chính thức (`employee_id`). |
| 9 | \- | Hệ thống ATS lưu `employee_id` vào hồ sơ ứng viên, cập nhật trạng thái trên bảng Kanban thành `HIRED` (Đã tuyển thành công), và tự động tạo Checklist Onboarding phân công cho các bộ phận: IT (chuẩn bị laptop, tài khoản email), Hành chính (thẻ nhân viên, chỗ ngồi), HR (chuẩn bị hợp đồng lao động thử việc). |
| 10 | Recruiter và Hiring Manager theo dõi tiến độ hoàn thành Checklist Onboarding trên hệ thống ATS cho đến ngày nhân viên chính thức đi làm. | Hệ thống gửi email nhắc nhở tự động cho các bộ phận trước ngày nhận việc 1 ngày. |

## **6\. Luồng sự kiện thay thế (Alternative Flows)**

* **A1 – Yêu cầu nộp lại giấy tờ không hợp lệ (AC-39):**  
  * Tại bước 5, nếu ảnh chụp CCCD bị mờ hoặc thông tin tài khoản ngân hàng sai: Recruiter nhấn "Yêu cầu nộp lại", chọn trường bị lỗi và nhập ghi chú yêu cầu nộp lại.  
  * Hệ thống tự động gửi email thông báo kèm link để ứng viên tải lại đúng loại giấy tờ bị thiếu.  
* **A2 – Ứng viên không đến nhận việc (No-show Handling \- E13-S5):**  
  * Đến ngày bắt đầu làm việc, ứng viên không đến nhận việc và từ chối liên hệ: Recruiter cập nhật trạng thái ứng viên thành `NO_SHOW`.  
  * Hệ thống tự động gửi lệnh hủy đồng bộ sang HRMS, tự động hoàn trả 1 chỉ tiêu tuyển dụng về Job tương ứng và đề xuất Recruiter danh sách các ứng viên dự phòng còn lại trong Talent Pool.

## **7\. Luồng ngoại lệ (Exception Flows)**

* **E1 – Lỗi kết nối API sang hệ thống HRMS (AC-38):**  
  * Tại bước 7, hệ thống HRMS bị mất kết nối hoặc trả về lỗi 500:  
    1. Hệ thống ATS không làm mất trạng thái phê duyệt của ứng viên.  
    2. Lưu payload đồng bộ vào Hàng đợi lỗi (Dead Letter Queue).  
    3. Hiển thị cảnh báo đỏ trên giao diện Recruiter: *"Đồng bộ dữ liệu sang HRMS thất bại (Lỗi kết nối API)."* kèm nút *"Đồng bộ lại thủ công"*. Recruiter có thể thử lại sau khi hệ thống HRMS được khôi phục.  
* **E2 – Lộ lọt dữ liệu nhạy cảm trong nhật ký:**  
  * Toàn bộ các thông tin nhạy cảm của ứng viên (CCCD, Ngân hàng) tuyệt đối không được in bản rõ (Plain text) ra các tệp log hệ thống. Mọi log đều phải được che định danh (Masking) theo quy định **BR-02**.

## **8\. Quy tắc nghiệp vụ (Business Rules)**

* **BR-02 (Bảo vệ dữ liệu cá nhân nhạy cảm):** Thông tin CCCD, số tài khoản ngân hàng, thông tin gia đình phải được mã hóa khi lưu trữ trong cơ sở dữ liệu và chỉ nhân sự phụ trách C\&B/Admin mới có quyền giải mã xem chi tiết.  
* **Trải nghiệm hội nhập:** Bắt buộc cung cấp thông tin Manager và Buddy đồng hành để giảm bớt sự bỡ ngỡ của nhân viên mới trong giai đoạn Pre-boarding.

# **UC-ATS-10: Quản lý kho ứng viên (Talent Pool) & CRM**

* **Mã Use Case:** UC-ATS-10  
* **Tên Use Case:** Quản lý kho ứng viên (Talent Pool) & CRM  
* **Phân hệ:** Quản trị Nguồn Ứng viên & Quan hệ Tuyển dụng (Talent Pool & CRM Service)  
* **Tác nhân chính:** Recruiter  
* **Tác nhân hỗ trợ:** ATS API Gateway, Vector Database, LLM AI Service, Notification Service  
* **Mối quan hệ:** Độc lập  
* **Lát triển khai:** Lát 4 (Talent Pool & CRM Campaigns)  
* **Mức độ ưu tiên:** Must Have (M)  
* **Mã FR liên quan:** FR-TP-01, FR-TP-02, FR-TP-03, FR-TP-04, FR-TP-05, FR-TP-06, FR-TP-07, FR-AI-04, FR-AI-20, BR-05, BR-11  
* **User Story liên quan:** E14-S1, E14-S2, E14-S3, E14-S4, E14-S5, E14-S6, AC-42, AC-43

## **1\. Mô tả tóm tắt**

Cho phép Recruiter lưu trữ, phân loại và tái khai thác nguồn ứng viên tiềm năng (những ứng viên có năng lực tốt, vào đến vòng phỏng vấn cuối nhưng trượt vì chỉ tiêu có hạn hoặc ứng viên nộp hồ sơ chủ động). Hệ thống hỗ trợ gắn thẻ (Tagging) đa chiều, tìm kiếm bằng từ khóa kết hợp tìm kiếm ngữ nghĩa (Semantic Search với Vector DB); tự động gợi ý các hồ sơ phù hợp từ Talent Pool khi công ty mở vị trí tuyển dụng mới (FR-AI-04); thiết lập và vận hành các chiến dịch gửi email tái gắn kết (Re-engagement Campaigns) tự động; đồng thời kiểm soát nghiêm ngặt sự đồng ý của ứng viên và quyền từ chối nhận tin (Unsubscribe) theo đúng quy định pháp luật (BR-05, BR-11).

## **2\. Điều kiện tiên quyết (Pre-conditions)**

1. Recruiter đã đăng nhập vào hệ thống ATS.  
2. Hệ thống đã có dữ liệu các ứng viên tiềm năng được gắn thẻ và có cờ `marketing_consent = TRUE`.

## **3\. Kết quả sau cùng (Post-conditions)**

* **Thành công:**  
  1. Các nhóm ứng viên tiềm năng được phân loại rõ ràng theo từng kho (ví dụ: "Senior Java Pool", "Marketing Talents").  
  2. Chiến dịch email Re-engagement được gửi thành công tới đúng các ứng viên còn đồng ý nhận tin; thống kê tỷ lệ mở mail, tỷ lệ nhấp link và tỷ lệ ứng tuyển lại được tổng hợp đầy đủ.  
  3. Khi có ứng viên bấm Unsubscribe, hệ thống ghi nhận ngay lập tức và ngừng gửi tin tiếp thị trong tương lai.  
* **Thất bại:** Hệ thống chặn gửi chiến dịch nếu vi phạm chính sách quyền riêng tư dữ liệu.

## **4\. Điểm kích hoạt (Trigger)**

Recruiter mở menu "Kho ứng viên tiềm năng" (Talent Pool & CRM) trên thanh điều hướng ATS.

## **5\. Luồng sự kiện chính (Basic Flow)**

| Bước | Tác nhân (Actor) | Hệ thống (System) |
| :---- | :---- | :---- |
| 1 | Recruiter truy cập phân hệ Talent Pool. | Hệ thống hiển thị danh sách các nhóm Talent Pool đã tạo kèm số lượng hồ sơ, các thẻ gắn (Tags) và ngày hoạt động gần nhất. |
| 2 | Recruiter tạo một Pool mới (ví dụ: "Nhân sự Lập trình viên Backend Tiềm năng"), thiết lập tiêu chí lọc tự động hoặc gắn hồ sơ thủ công. | Hệ thống khởi tạo kho dữ liệu nhóm `talent_pool`. |
| 3 | Khi một ứng viên đạt kết quả tốt ở vòng phỏng vấn nhưng không được chọn vì chỉ có 1 chỉ tiêu: Recruiter gắn thẻ \[Silver Medalist\], \[Java Spring\] và đưa vào nhóm Talent Pool. | Hệ thống lưu liên kết giữa Candidate và Talent Pool, ghi lịch sử chăm sóc vào hồ sơ ứng viên. |
| 4 | Khi công ty mở một vị trí tuyển dụng mới: Recruiter nhấn nút "Gợi ý ứng viên từ Talent Pool" (AI Candidate Suggestions). | Hệ thống kích hoạt Vector DB thực hiện tìm kiếm ngữ nghĩa (Semantic Search), so sánh vector yêu cầu của JD mới với vector hồ sơ ứng viên trong Talent Pool (**AC-34, AC-43**). |
| 5 | \- | Hệ thống trả về danh sách các ứng viên trong kho có độ tương đồng cao nhất kèm điểm Match Score ước tính, cho phép Recruiter đưa nhanh vào vòng Sàng lọc của Job mới mà không tốn chi phí đăng tin. |
| 6 | Recruiter chọn chức năng "Tạo Chiến dịch Chăm sóc" (Re-engagement Campaign). | Hệ thống hiển thị biểu mẫu thiết lập chiến dịch: Tên chiến dịch, Nhóm đối tượng gửi, Vị trí tuyển dụng mới gắn kèm, Mẫu email tuyển dụng lại (chứa biến cá nhân hóa `{candidate_name}`). |
| 7 | Recruiter nhấn "Gửi chiến dịch". | **Kiểm tra Consent & Opt-out (BR-05 / BR-11 / AC-42):** Hệ thống quét tập danh sách nhận tin, tự động lọc loại bỏ 100% các ứng viên có `marketing_consent = FALSE` hoặc đã từng bấm Hủy nhận tin (Unsubscribe). |
| 8 | \- | Hệ thống gửi email chiến dịch tới các ứng viên hợp lệ qua Notification Service; mỗi email bắt buộc đính kèm đường link ở chân trang: *"Hủy nhận thông báo cơ hội việc làm (Unsubscribe)"*. |
| 9 | Recruiter theo dõi Dashboard của chiến dịch: Tỷ lệ gửi thành công, Tỷ lệ mở email (Open Rate), Tỷ lệ nhấp link (Click-through Rate), và Số hồ sơ nộp lại thành công. | Hệ thống biểu diễn trực quan các chỉ số đo lường hiệu quả chuyển đổi của chiến dịch CRM. |

## **6\. Luồng sự kiện thay thế (Alternative Flows)**

* **A1 – Ứng viên bấm Hủy nhận tin (Unsubscribe \- BR-05 / BR-11):**  
  * Ứng viên nhận được email nhưng không còn nhu cầu và nhấp vào liên kết "Hủy nhận thông báo" ở chân thư:  
    1. Hệ thống mở trang xác nhận hủy đăng ký đơn giản (1 cú nhấp chuột).  
    2. Hệ thống cập nhật trường `marketing_consent = FALSE` và lưu thời điểm hủy nhận tin vào bảng `candidate_preferences`.  
    3. Hệ thống thông báo xác nhận: *"Bạn đã hủy nhận tin thành công. Chúng tôi sẽ không gửi email tiếp thị việc làm tới bạn nữa."*  
    4. Kể từ thời điểm này, mọi chiến dịch Re-engagement trong tương lai tự động loại trừ email này.

## **7\. Luồng ngoại lệ (Exception Flows)**

* **E1 – Cố tình gửi email tiếp thị cho ứng viên đã từ chối nhận tin:**  
  * Hệ thống có cơ chế kiểm tra chặn cấp API Gateway: nếu một chiến dịch chứa người nhận đã `Unsubscribe`, hệ thống tự động loại bỏ người nhận đó ra khỏi hàng đợi gửi và ghi log cảnh báo an ninh, bảo đảm không bao giờ vi phạm quy định pháp lý về thư rác (Spam).

## **8\. Quy tắc nghiệp vụ (Business Rules)**

* **BR-05 & BR-11 (Tôn trọng quyền riêng tư & Opt-out):** Chỉ được gửi email tiếp thị cơ hội nghề nghiệp cho những ứng viên đã đồng ý nhận tin; đường dẫn Unsubscribe là bắt buộc trên 100% email chăm sóc và phải có hiệu lực ngay lập tức khi người dùng thao tác.

# **UC-ATS-11: Xem Dashboard & Báo cáo tuyển dụng**

* **Mã Use Case:** UC-ATS-11  
* **Tên Use Case:** Xem Dashboard & Báo cáo tuyển dụng  
* **Phân hệ:** Báo cáo & Bảng điều khiển Tuyển dụng (Dashboard & Analytics Service)  
* **Tác nhân chính:** Recruiter, Hiring Manager, Ban lãnh đạo & C\&B  
* **Tác nhân hỗ trợ:** ATS API Gateway, Reporting Engine  
* **Mối quan hệ:** Độc lập (Tổng hợp số liệu từ toàn bộ các dịch vụ)  
* **Lát triển khai:** Lát 1 (Basic Stats), Lát 3 (Funnel & Time-to-Hire), Lát 4 (Full Analytics & Export)  
* **Mức độ ưu tiên:** Must Have (M)  
* **Mã FR liên quan:** FR-DSH-01, FR-DSH-02, FR-DSH-03, FR-DSH-04, FR-DSH-05, FR-DSH-06, FR-DSH-07, BR-01  
* **User Story liên quan:** E8-S1, E8-S2, E8-S3, E8-S4, AC-40, AC-41

## **1\. Mô tả tóm tắt**

Cung cấp các bảng điều khiển (Dashboard) trực quan theo thời gian thực và hệ thống báo cáo phân tích số liệu tuyển dụng chuyên sâu cho từng nhóm vai trò: Recruiter xem danh sách việc cần xử lý hàng ngày; Hiring Manager xem tiến độ tuyển dụng của phòng ban mình; Ban lãnh đạo & C\&B xem bức tranh toàn cảnh tuyển dụng của doanh nghiệp. Các chỉ số nòng cốt bao gồm: Thời gian tuyển dụng trung bình (Time-to-Hire), Chi phí tuyển dụng trên mỗi nhân sự (Cost-per-Hire), Tỷ lệ chuyển đổi qua từng giai đoạn của phễu tuyển dụng (Recruitment Funnel Conversion Rate), Tỷ lệ chấp nhận/từ chối Offer, Báo cáo hiệu quả các kênh tuyển dụng và hỗ trợ lọc dữ liệu đa chiều, xuất báo cáo ra định dạng Excel hoặc PDF.

## **2\. Điều kiện tiên quyết (Pre-conditions)**

Người dùng đã đăng nhập vào ATS Portal với vai trò Recruiter, Hiring Manager hoặc Ban lãnh đạo & C\&B.

## **3\. Kết quả sau cùng (Post-conditions)**

* **Thành công:** Báo cáo số liệu và biểu đồ trực quan được hiển thị chính xác theo đúng phạm vi phân quyền dữ liệu của người dùng; tệp xuất báo cáo Excel/PDF được tạo thành công theo đúng bộ lọc đang chọn.  
* **Thất bại:** Hệ thống chặn truy cập dữ liệu của phòng ban khác đối với vai trò Hiring Manager.

## **4\. Điểm kích hoạt (Trigger)**

Người dùng nhấn vào mục "Báo cáo & Dashboard" (Reports & Dashboard) trên menu điều hướng ATS.

## **5\. Luồng sự kiện chính (Basic Flow)**

| Bước | Tác nhân (Actor) | Hệ thống (System) |
| :---- | :---- | :---- |
| 1 | Người dùng truy cập phân hệ Báo cáo & Dashboard. | Hệ thống xác thực vai trò và phòng ban của người dùng qua API Gateway (**BR-01 / AC-41**):- *Nếu là Ban lãnh đạo & C\&B / Recruiter:* Cung cấp quyền xem toàn công ty hoặc lọc theo mọi phòng ban.- *Nếu là Hiring Manager:* Hệ thống tự động khóa bộ lọc chỉ hiển thị dữ liệu thuộc phòng ban mà HM phụ trách. |
| 2 | \- | Hệ thống tổng hợp dữ liệu và hiển thị các khối chỉ số tổng quan (KPI Cards):- Tổng số Job đang mở tuyển.- Tổng số hồ sơ tiếp nhận mới trong tháng.- Tổng số nhân sự đã tuyển dụng thành công (`HIRED`).- Thời gian tuyển dụng trung bình (**Average Time-to-Hire** \- số ngày từ lúc Requisition được duyệt đến khi ứng viên chấp nhận Offer). |
| 3 | Người dùng xem biểu đồ Phễu tuyển dụng (Recruitment Funnel Chart). | Hệ thống hiển thị trực quan tỷ lệ chuyển đổi qua các vòng: Mới nộp (100%) \-\> Sàng lọc đạt (x%) \-\> Phỏng vấn đạt (y%) \-\> Đã gửi Offer (z%) \-\> Đã nhận việc (t%). Giúp nhận diện chính xác các điểm nghẽn (Bottlenecks) trong quy trình. |
| 4 | Người dùng xem biểu đồ Cơ cấu nguồn ứng viên (Source Distribution) và Hiệu quả kênh. | Hệ thống hiển thị biểu đồ tròn và bảng so sánh: Số lượng CV và tỷ lệ chuyển đổi đến từ Career Portal, TopCV, VietnamWorks, LinkedIn và Giới thiệu nội bộ (Referral). |
| 5 | Người dùng xem biểu đồ Tỷ lệ Offer: Tỷ lệ Chấp thuận (Offer Acceptance Rate) và Tỷ lệ Từ chối kèm biểu đồ phân rã các lý do từ chối phổ biến nhất. | Hệ thống phân tích số liệu theo các mã lý do từ chối chuẩn hóa đã được ghi nhận. |
| 6 | Người dùng thay đổi bộ lọc: Khoảng thời gian (Tháng này, Quý này, Tùy chỉnh), Phòng ban, Vị trí tuyển dụng, hoặc Chuyên viên tuyển dụng phụ trách. | Hệ thống tự động tính toán lại và làm mới toàn bộ các chỉ số, biểu đồ theo thời gian thực. |
| 7 | Người dùng nhấn nút "Xuất báo cáo" (Export) và chọn định dạng Excel (`.xlsx`) hoặc Báo cáo tóm tắt (`.pdf`). | Hệ thống khởi tạo tệp báo cáo chuẩn hóa, nén dữ liệu và kích hoạt tải về tệp tin an toàn về máy tính của người dùng (**E8-S2**). |

## **6\. Luồng sự kiện thay thế (Alternative Flows)**

* **A1 – Bảng điều khiển tác nghiệp hàng ngày của Recruiter (My Daily Dashboard \- E8-S1):**  
  * Recruiter đăng nhập vào trang chủ: Hệ thống hiển thị bảng "Việc cần làm hôm nay" gồm: Số CV mới nộp cần duyệt, Lịch phỏng vấn sắp diễn ra trong ngày, Danh sách hồ sơ bị cảnh báo quá hạn SLA trên Kanban và các Offer đang chờ phản hồi.

## **7\. Luồng ngoại lệ (Exception Flows)**

* **E1 – Hiring Manager cố tình xem dữ liệu phòng ban khác (BR-01 / AC-41):**  
  * Hiring Manager phòng Kỹ thuật cố tình chỉnh sửa tham số `department_id` trên URL hoặc gọi API để xem số liệu của phòng Kinh doanh: Hệ thống Gateway chặn truy cập ngay lập tức, trả về mã lỗi `HTTP 403 Forbidden` và chỉ trả về dữ liệu đúng thẩm quyền của phòng Kỹ thuật.

## **8\. Quy tắc nghiệp vụ (Business Rules)**

* **BR-01 (Cô lập dữ liệu báo cáo):** Nghiêm ngặt tuân thủ phân quyền phòng ban; số liệu tài chính lương chỉ hiển thị cho Ban lãnh đạo & C\&B, tuyệt đối không hiển thị trên Dashboard của Interviewer hay nhân viên thông thường.  
* **Độ chính xác dữ liệu (AC-40):** Các công thức tính toán Time-to-Hire, Funnel Conversion Rate phải khớp chính xác 100% với số liệu kiểm tra thủ công trên tập dữ liệu mẫu.

# **PHẦN IV: MA TRẬN TRUY VẾT YÊU CẦU TOÀN DIỆN (TRACEABILITY MATRIX)**

Bảng ma trận đối chiếu 14 Use Cases với các Yêu cầu chức năng (FR), User Stories, Tiêu chí nghiệm thu (AC), Quy tắc nghiệp vụ (BR) và Lát cắt triển khai (Slice):

| Mã Use Case | Tên Use Case | Nhóm Phân hệ | Mã FR Ánh xạ | User Stories Liên quan | Tiêu chí Nghiệm thu (AC) | Quy tắc Nghiệp vụ (BR) | Lát triển khai (Slice) |
| :---- | :---- | :---- | :---- | :---- | :---- | :---- | :---- |
| **UC-CP-01** | Xem & Lọc tin tuyển dụng | Career Portal | FR-CP-01, FR-CP-02, FR-CP-08 | E2-S1, E2-S2, E2-S3 | AC-11 | BR-01, BR-04, BR-07 | Lát 1 |
| **UC-CP-02** | Nộp hồ sơ ứng tuyển & Ghi nhận Consent | Career Portal | FR-CP-03 đến 07, FR-CAN-10, FR-AI-01 | E2-S4 đến S8, E5-S3 | AC-05, 06, 07, 08, 09, 16, 17 | BR-02, BR-05, BR-06, BR-10 | Lát 1 & 2 |
| **UC-CP-03** | Tạo link giới thiệu cá nhân & Xác thực nhân viên | Career Portal | FR-JP-10, 11, 14, 15 | E12-S4, E12-S6, E12-S7 | AC-09, AC-10, AC-15 | BR-06 | Lát 4 |
| **UC-ATS-01** | Cấu hình & Phân quyền hệ thống | ATS Nội bộ | FR-ADM-01 đến 05, FR-GW-02, 04 | E1-S1 đến E1-S5 | AC-01, AC-02, AC-03, AC-04 | BR-01, BR-02 | Lát 0 |
| **UC-ATS-02** | Quản lý website tuyển dụng | ATS Nội bộ | FR-ADM-04, Model 3.11 | E1-S4 | \- | BR-01 | Lát 1 |
| **UC-ATS-03** | Quản lý vị trí tuyển dụng (Job & JD) | ATS Nội bộ | FR-JOB-01 đến 07, FR-JOB-10 đến 12 | E4-S1 đến E4-S6 | AC-11, AC-12 | BR-01, BR-04, BR-07 | Lát 1 & 2 |
| **UC-ATS-04** | Quản lý đăng tuyển đa kênh & Nguồn ứng viên | ATS Nội bộ | FR-JP-01 đến 06, FR-JP-12, 13 | E12-S1, E12-S2, E12-S3, E12-S5 | AC-13, AC-14, AC-15 | BR-01 | Lát 4 |
| **UC-ATS-05** | Quản lý & Phê duyệt đề xuất tuyển dụng | ATS Nội bộ | FR-WF-01 đến 04 | E3-S1 đến E3-S5 | AC-19, AC-20 | BR-01, BR-04 | Lát 1 |
| **UC-ATS-06** | Vận hành quy trình tuyển dụng (Kanban) & Sàng lọc AI | ATS Nội bộ | FR-WF-10 đến 17, FR-AI-01 đến 05, 10, 12 | E6-S1 đến S7, E9-S1 đến S3 | AC-21, 22, 23, 29, 30, 31 | BR-01, BR-02, BR-03, BR-08, BR-09 | Lát 1 & 2 |
| **UC-ATS-07** | Đặt lịch phỏng vấn & Nhập Scorecard | ATS Nội bộ | FR-INT-01 đến 08, FR-AI-11 | E10-S1 đến E10-S7 | AC-26, AC-27, AC-28, AC-32 | BR-01, BR-02 | Lát 3 |
| **UC-ATS-08** | Quản lý Offer | ATS Nội bộ | FR-OFF-01 đến 07 | E11-S1 đến E11-S6 | AC-35, AC-36, AC-37 | BR-04 | Lát 3 |
| **UC-ATS-09** | Quản lý Pre-boarding, Onboarding & Đồng bộ HRMS | ATS Nội bộ | FR-OFF-08, FR-ONB-01 đến 06, FR-WF-22 | E11-S7, E13-S1 đến S5 | AC-38, AC-39 | BR-02 | Lát 3 & 4 |
| **UC-ATS-10** | Quản lý kho ứng viên (Talent Pool) & CRM | ATS Nội bộ | FR-TP-01 đến 07, FR-AI-04, 20 | E14-S1 đến E14-S6 | AC-42, AC-43 | BR-05, BR-11 | Lát 4 |
| **UC-ATS-11** | Xem Dashboard & Báo cáo tuyển dụng | ATS Nội bộ | FR-DSH-01 đến 07 | E8-S1 đến E8-S4 | AC-40, AC-41 | BR-01 | Lát 1, 3, 4 |

*Tài liệu Đặc tả Chi tiết Use Case này là thành phần cốt lõi thuộc bộ hồ sơ BAX22 ATS, làm cơ sở trực tiếp để triển khai thiết kế giao diện (UI/UX Wireframes), thiết kế cơ sở dữ liệu (Database Schema / ERD), xây dựng kịch bản kiểm thử (Test Cases / Test Plan) và nghiệm thu chức năng hệ thống.*