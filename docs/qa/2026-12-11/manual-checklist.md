# Checklist web + mobile ngày 11/12/2026

Các trạng thái ban đầu là phạm vi bằng chứng, không phải kết quả manual của mọi dòng. Điền Actual, người kiểm tra và ảnh/video sau mỗi bước. API_PASS không đồng nghĩa UI_PASS.

| ID | Ưu tiên | Thao tác | Kết quả cần thấy | Trạng thái ban đầu |
|---|---|---|---|---|
| AUTH-01 | P0 | Web/mobile login student | Đúng identity student@gmail.com; thấy khóa được cấp quyền | API_PASS_UI_PENDING |
| AUTH-02 | P0 | Login lecturer/admin/coordinator trong phiên trình duyệt riêng | Menu đúng vai trò; không dùng một tab thay role | API_PASS_UI_PENDING |
| AUTH-03 | P1 | Sai mật khẩu | Báo lỗi; không mở dashboard | NOT_RUN |
| AUTH-04 | P1 | locked@gmail.com / locked123 | Tài khoản LOCKED bị chặn | NOT_RUN |
| AUTH-05 | P0 | Logout rồi Back; mở lại app | Không đọc trang có quyền bằng phiên đã xóa cục bộ; server revocation chưa có API | NOT_RUN |
| AUTH-06 | P0 | Mở trang/API trước login | 401 tại /api/auth/me; web điều hướng login | API_PASS_UI_PENDING |
| WEB-01 | P1 | Dashboard: tìm DSA và chuỗi KHONG-TON-TAI | Lọc đúng, trạng thái rỗng; không crash | NOT_RUN |
| WEB-02 | P0 | Course 13: Tổng quan, roster, submissions | Đúng khóa; roster có ACTIVE/REVOKED; bài nộp scoped đúng | API_PASS_UI_PENDING |
| WEB-03 | P0 | Reload trực tiếp /course/13#terms và /schedule | Không 404 từ Nginx; menu/route còn đúng | NOT_RUN |
| WEB-04 | P1 | Mở /register-session với student | Ghi lỗi undefined.name nếu tái hiện; không coi đã fix | KNOWN_GAP |
| WEB-05 | P1 | Mở /profile, so identity và thử logout | Nội dung fixture/logout từng có lỗi; ghi actual | KNOWN_GAP |
| WEB-06 | P2 | Library: tìm algorithm và mở chi tiết | Catalog mẫu có nhãn; không mô tả dữ liệu thư viện thật | NOT_RUN |
| LAB-01 | P0 | Lecturer chọn LAB [MANUAL-20261211] 01 LIVE | Đúng 2 bài Echo/Sum, pinned v1; cửa sổ đến 11/12 18:00 ICT | API_PASS_UI_PENDING |
| LAB-02 | P0 | Student chọn Echo trên web/mobile | Đề giống nhau; workspace đúng cùng account/LAB | NOT_RUN |
| LAB-03 | P0 | Save sample echo-correct.py; reload rồi mở thiết bị kia | Source đã lưu và revision server nhất quán | API_PASS_UI_PENDING |
| LAB-04 | P0 | Để web/mobile cùng mở một workspace; sửa khác nhau rồi Save | Không âm thầm ghi đè stale revision; thông báo conflict/reload | NOT_RUN |
| LAB-05 | P0 | Run Echo đúng | SUCCESS; public test stdout SPM 10AM; không lộ hidden input | API_PASS_UI_PENDING |
| LAB-06 | P0 | Submit Echo đúng | Receipt một ID; judgment COMPLETED/ACCEPTED 100; hidden chỉ tổng hợp | API_PASS_UI_PENDING |
| LAB-07 | P1 | Submit code sai echo-wrong.py | WRONG_ANSWER; điểm từ test, không từ AI | NOT_RUN |
| LAB-08 | P1 | Run runtime-error.py | RUNTIME_ERROR; có stderr; giao diện còn dùng được | NOT_RUN |
| LAB-09 | P1 | Run bounded-recursion.py | RecursionError/RUNTIME_ERROR có căn cứ; không treo UI | NOT_RUN |
| LAB-10 | P1 | Run/Submit Sum bằng sum-correct.py | 2 3 ->5, 0 0 ->0, -7 2 ->-5; hidden không lộ | NOT_RUN |
| LAB-11 | P0 | Mở [MANUAL-20261211] 03 EXPIRED | Dù LAB có state LIVE, practiceAccess theo thời gian đóng; không được ghi/nộp | NOT_RUN |
| LAB-12 | P1 | Lecturer chuyển LAB 02 SCHEDULED sang LIVE | Chỉ LAB riêng này đổi state; expectedStateVersion hợp lệ | NOT_RUN |
| LAB-13 | P1 | Lecturer sửa bài 03 Draft, verify rồi publish | Draft không hiện cho student trước publish; metadata verify không thay phép chạy thật | NOT_RUN |
| LAB-14 | P1 | Lecturer chỉnh/publish v2 Echo sau khi LAB đang pin v1 | LAB cũ còn v1; lịch sử submission v1 không bị thay | NOT_RUN |
| LAB-15 | P0 | Xem submission cũ rồi tiếp tục sửa workspace | Source của bài nộp cũ bất biến; không đổi theo editor | NOT_RUN |
| MONITOR-01 | P0 | Lecturer dashboard class-1: tìm student và chuỗi không tồn tại | Không trùng sinh viên do collision ID; empty state đúng | NOT_RUN |
| MONITOR-02 | P0 | Mobile sửa source trong LIVE LAB; lecturer web mở Live code | Thấy source/draft hiện tại; không cần Save để gọi nó là live draft | NOT_RUN |
| MONITOR-03 | P0 | Đưa mobile xuống nền >15 giây | Draft hết lease/không còn giả là live; saved code còn nguyên | NOT_RUN |
| MONITOR-04 | P1 | Lecturer xem case có evidence và bấm đóng bằng chuột | Đọc snapshot/line/test; modal đóng bình thường | NOT_RUN |
| MONITOR-05 | P1 | Đọc case rồi mở lại popup thông báo | Read receipt chỉ sau tải nội dung; badge/read state cập nhật | NOT_RUN |
| MONITOR-06 | P0 | Admin mở Terms/case audit | Điểm vào Terms đúng; case read-only, không có quyền Dismiss của lecturer | NOT_RUN |
| MONITOR-07 | P0 | Student truy cập issue-cases hoặc workspace người khác | 403/404 đúng scope; không lộ chẩn đoán/code người khác | API_PASS_UI_PENDING |
| AI-01 | P0 | Save/Run/Submit Echo đúng rồi xem assessment theo đúng assignmentId | PENDING/EVALUATING -> INSUFFICIENT_EVIDENCE nếu không có taxonomy match; không ép sinh ra case | API_OBSERVED |
| AI-02 | P1 | Run bounded-recursion.py, lecturer xem assessment mới | Chỉ có case khi model trả finding + evidence hợp lệ; không hứa model nhất định phát hiện | NOT_RUN |
| AI-03 | P1 | Thử print(120) rồi xem nhãn INFINITE_RECURSION | Không được coi fixed print là chứng cứ recursion | NOT_RUN |
| AI-04 | P0 | Mở case cũ E2E/fixture | Ghi rõ historical/fixture; không dùng làm bằng chứng inference hôm nay | NOT_RUN |
| AI-05 | P1 | Grouping hai account cùng LAB/bài/version/loại lỗi | Cần student2 provision+ACTIVE membership; hiện chưa sẵn sàng | BLOCKED |
| AI-06 | P0 | Trợ lý: Cách xem lịch học? | Có nguồn hướng dẫn; local-retrieval khi API trợ lý thiếu | NOT_RUN |
| AI-07 | P1 | Trợ lý: Hôm nay tôi học lớp nào? | Báo thiếu live data; không bịa lịch cá nhân | NOT_RUN |
| AI-08 | P1 | Mở TSSA hoặc gọi /api/v1/profiles | Unavailable/404 phải giữ; không demo TSSA như đã tích hợp | KNOWN_GAP |
| MOBILE-01 | P0 | Mở Kết nối máy chủ: kiểm tra/lưu host hiện tại | HTTPS host mới, /api không bị lặp; token theo origin | NOT_RUN |
| MOBILE-02 | P0 | Khóa học -> DSA LAB -> Workspace | Không màn đen; card/keyboard/cuộn đọc được trên Medium Phone | NOT_RUN |
| MOBILE-03 | P0 | Lịch -> ngày 11/12/2026 -> lịch MANUAL 10:00 | Hiện 10:00-11:30 ICT; course lịch là 1, CodePulse là13/class-1 | API_PASS_UI_PENDING |
| MOBILE-04 | P1 | Thêm: bài nộp, registrations, account, health | Màn có loading/error/empty và nút Back; không đen | NOT_RUN |
| MOBILE-05 | P0 | Assistant -> mic -> tự cấp quyền -> nói Cách xem lịch học? | Text vào composer; không tự gửi; sửa được rồi mới Gửi | HUMAN_REQUIRED |
| MOBILE-06 | P1 | Từ chối mic ở bước hệ điều hành | Báo lỗi phù hợp; bàn phím vẫn dùng được | HUMAN_REQUIRED |
| MOBILE-07 | P0 | Đọc câu trả lời và bấm Dừng | Không autoplay; dừng khi ra màn/đưa app nền; nghe chất lượng bằng người thật | HUMAN_REQUIRED |
| MOBILE-08 | P1 | Chọn English, hỏi gợi ý và đọc | Locale speech đổi; nội dung không tự dịch | NOT_RUN |
| MOBILE-09 | P1 | Tắt mạng thiết bị rồi mở lại/khôi phục mạng | Hiện lỗi/retry; không báo Save/Submit server thành công khi offline | NOT_RUN |
| MOBILE-10 | P1 | Mở cùng account 2 thiết bị rồi đổi server origin | Không tái sử dụng token origin cũ; re-login rõ ràng | NOT_RUN |
| MANAGEMENT-01 | P1 | Coordinator xem registrations Pending/Approved | Dữ liệu và quyền đúng; không dùng sample biểu đồ làm số thật | API_PASS_UI_PENDING |
| MANAGEMENT-02 | P1 | Student tạo registration với specialRequest MANUAL-20261211 | Coordinator thấy đúng ID; reload vẫn còn | NOT_RUN |
| MANAGEMENT-03 | P1 | Coordinator approve/decline một registration MANUAL mới | Không xử lý hai lần; decline có lý do; không thao tác hồ sơ cũ | NOT_RUN |
| MANAGEMENT-04 | P2 | Màn Ghép lớp/overview: thay môn/ngôn ngữ/hình thức | Kết quả lọc theo tiêu chí; chưa suy ra assignment đã persist hoặc AI ranking | NOT_RUN |
| MANAGEMENT-05 | P0 | Coordinator xem lịch MANUAL 10:00; student xem cùng lịch | ID và giờ thống nhất sau UTC->ICT | NOT_RUN |
| MANAGEMENT-06 | P1 | Tạo yêu cầu đổi/bù/absence | /api/session-requests thiếu: báo unavailable, không giả lưu thành công | KNOWN_GAP |
| MANAGEMENT-07 | P1 | Lecturer sửa nội dung/feedback và lưu | Shared PATCH detail/tutor-feedback thiếu; ghi là API gap | KNOWN_GAP |
| OPERATIONS-01 | P0 | Grafana -> SPM Operations: chờ ít nhất2 phút sau startup | CPU/RAM/disk/uptime từ Debian thật; không NO DATA giả thành0 | LIVE_VERIFIED |
| OPERATIONS-02 | P0 | Kiểm tra dependency backend/nginx/Gitea/Grafana/Ollama | UP chỉ khi HTTP200; Ollama UP không chứng minh inference | LIVE_VERIFIED |
| OPERATIONS-03 | P1 | Logs: chọn staging, regex error|failed|timeout|CodePulse | Có log Loki; phân biệt timestamp/severity và lịch sử | LIVE_VERIFIED |
| OPERATIONS-04 | P1 | Xem Hardware sensor temperatures | Sensor thật hoặc NO DATA; không điền số mẫu | LIVE_VERIFIED |
| OPERATIONS-05 | P1 | Admin mở audit/trace/backup list | Trả record có thật; không báo persisted nếu chưa ghi | NOT_RUN |
| OPERATIONS-06 | P1 | Tạo backup mới của term; verify/drill bản vừa tạo | Artifact/hash tồn tại; KHÔNG restore/tamper/delete shared data | NOT_RUN |
| OPERATIONS-07 | P1 | Báo cáo session/LAB N=0 | null/N/A; không NaN/Infinity và không dùng data LAB khác | NOT_RUN |
| OPERATIONS-08 | P2 | Reset term, restore, phá backup, revoke member chính | Chỉ mô tả hoặc chạy trên DB disposable; loại khỏi demo shared | EXCLUDED_SHARED |
