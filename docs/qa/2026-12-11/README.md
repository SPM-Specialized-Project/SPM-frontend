# Manual test SPM web + mobile — 10:00 ngày 11/12/2026

Múi giờ: **Asia/Ho_Chi_Minh (UTC+7)**. Bộ này được chuẩn bị tối 10/12 trên staging, dữ liệu lưu PostgreSQL. Các dòng chưa thực hiện UI giữ NOT_RUN/HUMAN_REQUIRED; không xem kết quả CI/API là chứng nhận manual toàn bộ app.

## Mở ngay

| Thành phần | Địa chỉ / bản dùng |
|---|---|
| Web | https://plug-korea-combining-against.trycloudflare.com/login |
| DSA/CodePulse | https://plug-korea-combining-against.trycloudflare.com/course/13#terms |
| Backend | https://plug-korea-combining-against.trycloudflare.com/api/health |
| Grafana dashboard | https://plug-korea-combining-against.trycloudflare.com/observation/grafana/d/spm-operations/spm-operations |
| Gitea | https://plug-korea-combining-against.trycloudflare.com/git/ |
| Web source deployed | `2d721f0aa466d3f7b49b20cc21d6360b424c9904` |
| Deploy + E2E | [Actions 48567933618](https://github.com/SPM-Specialized-Project/SPM-frontend/actions/runs/48567933618) — success; 33 Playwright pass |
| Observability setup | [Actions 48569461105](https://github.com/SPM-Specialized-Project/SPM-frontend/actions/runs/48569461105) — success, applied on the actual Debian runner |
| Mobile source | `cd91df20fadaed3bf9341305074e28f58c7951b5`; local Android debug built with the host above |
| Mobile release build | [Actions 48570929173](https://github.com/Tung-Quan/SPM-mobile/actions/runs/48570929173); success; release APK đã tải về máy |

Quick Tunnel can change after a tunnel restart. The current Actions summary is the source for the host. The mobile server connection screen accepts the host root or `/api`, then normalizes it. A saved server overrides the compiled default.

## Chuẩn bị từ 09:40 đến 10:00

1. **09:40:** giữ máy Debian, mạng và runner hoạt động. Mở health; cần HTTP200 và `storage: postgresql`. Không chạy lại deploy chỉ để refresh màn hình vì có thể thay tunnel/làm đứt phiên đang demo.
2. **09:42:** mở Grafana, chọn `staging`, Last30minutes, refresh15s. Xem backend/nginx/Gitea, CPU, RAM, disk, tuổi bản health và sensors. Chờ2phút nếu vừa khởi động metrics. NO DATA cần kiểm tra datasource/exporter.
3. **09:45:** mở browser student và browser/profile lecturer riêng. Phiên ứng dụng hết hạn sau8giờ, vì vậy đăng nhập lại buổi sáng; không dựa vào phiên mở từ tối hôm trước. Bật DevTools Network để lưu request khi lỗi.
4. **09:47:** mở Medium Phone; nếu cần dùng điện thoại thật, cài APK arm64 từ artifact mobile. App → Kết nối máy chủ → nhập host hiện tại → Kiểm tra và lưu → đăng nhập student.
5. **09:50:** mở DSA LAB → vuốt thanh tab sang phải → **Luyện code** → LAB có tên `[MANUAL-20261211] 01 LIVE web-mobile 10AM`; chọn Echo. Thực hiện Run một lần. Có lỗi thì ghi HTTP code, request ID và giờ; không xóa dữ liệu để che lỗi.
6. **09:55:** đối chiếu source đã Save giữa web/mobile, mở lecturer dashboard và Grafana. Chỉ để một thiết bị sửa workspace tại một thời điểm trong phần demo chính; dành case conflict riêng.
7. **10:00:** thực hiện kịch bản bên dưới. LAB chính mở tới **18:00 ngày11/12**, không phải chỉ một giờ từ lúc seed.

Kiểm tra lại bằng lệnh chỉ đọc dữ liệu nghiệp vụ (có tạo phiên login mới):

```powershell
Set-Location 'C:\Users\tungq\.codex\worktrees\demo-20261211\SPM-frontend'
node deploy/manual/check-readiness.mjs --base-url https://plug-korea-combining-against.trycloudflare.com
```

Kết quả nằm ở [data/readiness.json](data/readiness.json). Script không reset, restore hay sửa LAB. Nếu host đổi, thay URL của lệnh và của mobile.

## Tài khoản fixture

Đây là tài khoản demo đã có trong source; không phải thông tin tài khoản cá nhân.

| Tác vụ | Email | Password | Ghi chú quyền hiện tại |
|---|---|---|---|
| Student chính | student@gmail.com | student123 | Có workspace/LAB đã seed |
| Lecturer CodePulse | lecturer@gmail.com | lecturer123 | Quản lý bài/LAB/class-1, dashboard và assessment |
| Lecturer roster legacy | tutor@gmail.com | tutor123 | Role API là lecturer; roster13 trả200 |
| Coordinator | coordinator@gmail.com | coordinator123 | Registrations, báo cáo/điều phối, lịch mẫu đã tạo |
| Admin | admin@gmail.com | admin123 | Terms và operations; case audit đọc theo policy |
| Account thiếu membership | student2@gmail.com | student2123 | Login được; chưa dùng làm bằng chứng grouping |
| Account LOCKED | locked@gmail.com | locked123 | Dùng case login bị từ chối |

Live probe ghi nhận `lecturer@gmail.com` đọc roster13 trả403, trong khi student/tutor đọc được. Quyền quản lý CodePulse class-1 và quyền roster legacy không hoàn toàn trùng. Dùng đúng account theo tác vụ và ghi actual nếu UI từ chối; không giả định tên role đủ để truy cập mọi endpoint.

## Dữ liệu đã tạo

Toàn bộ ID/source/version/timestamp ở [data/manifest.json](data/manifest.json). Chạy script prepare lần nữa sẽ tìm ID hiện hữu trước khi tạo; không reset một LAB đã bị thay đổi trong buổi manual.

| Dữ liệu | ID / ý nghĩa |
|---|---|
| Course / classroom / term | `13` / `class-1` / `term-2026-1` — ba namespace khác nhau |
| LAB chính | `manual-20261211-live`; LIVE, practiceAccess OPEN; hết hạn 11/12 18:00 ICT |
| LAB dành đổi state | `manual-20261211-scheduled`; SCHEDULED; cửa sổ09:30–12:30 ngày11/12; lecturer tự chuyển LIVE trong case riêng |
| LAB hết hạn | `manual-20261211-expired`; entity còn LIVE nhưng practiceAccess CLOSED do thời gian09/12; dùng kiểm tra chặn ghi |
| Echo v1 | `manual-20261211-echo` / `manual-20261211-echo-v1` |
| Sum v1 | `manual-20261211-sum` / `manual-20261211-sum-v1` |
| Assignment nháp | `manual-20261211-draft`; để lecturer sửa/verify/publish trong manual |
| Lịch sáng mai | `manual-20261211-session`; 10:00–11:30 ICT; legacy course1, coordinator tạo; student đọc được. Lịch này tách khỏi course13 CodePulse |
| Bài nộp seed | `submission-439aa906-1742-4661-a0f5-c4668809e2fe`; ACCEPTED100,2/2tests |

Nguồn Python dùng ngay:

| File | Bài / expected |
|---|---|
| [echo-correct.py](data/echo-correct.py) | Echo: Run public `SPM 10AM`; Submit ACCEPTED100 |
| [echo-wrong.py](data/echo-wrong.py) | Echo: WRONG_ANSWER |
| [sum-correct.py](data/sum-correct.py) | Sum: `2 3`→5, `0 0`→0, `-7 2`→-5 |
| [sum-wrong-boundary.py](data/sum-wrong-boundary.py) | Pass positive public input; fail boundary hidden tests |
| [runtime-error.py](data/runtime-error.py) | Có RuntimeError rõ ràng, không phải hỏng máy runner |
| [bounded-recursion.py](data/bounded-recursion.py) | Có RecursionError; cần AI evidence thật nếu tạo case |
| [fixed-print.py](data/fixed-print.py) | `print(120)` không đủ làm bằng chứng recursion |
| [live-draft.py](data/live-draft.py) | Đổi marker khi demo lecturer nhìn draft |

Các hidden input trong bộ dữ liệu là thông tin của người chuẩn bị test; student UI/API chỉ được thấy tổng hợp hidden tests. Không dán hidden tests vào slide/student screen khi demo cơ chế che dữ liệu.

## Kịch bản chính khoảng 25–35 phút

### 1. Đăng nhập, quyền và course — 5 phút

- Student web/mobile: so email, mở DSA LAB, roster và bài nộp. Tìm một chuỗi không tồn tại để xem empty state.
- Lecturer: mở classroom đúng được phân công. Admin: xác nhận điểm vào Terms và case read-only.
- Student gọi issue-cases không được đọc; role UI không tự cấp quyền backend.

### 2. Save, Run, Submit và đồng bộ — 10 phút

1. Student web mở LAB01/Echo. Dùng Ctrl+F tìm `MANUAL-20261211` nếu danh sách LAB dài. Dán echo-correct rồi **Save**, ghi revision. Reload trang; source vẫn còn.
2. Mobile mở DSA LAB, vuốt thanh tab sang phải đến **Luyện code**, rồi tìm cùng LAB/bài. Danh sách còn nhiều LAB E2E cũ; tìm ba LAB MANUAL mới ở cuối, không chọn LAB E2E đã hủy. Reload/đi lại workspace để lấy persisted source. So source, assignmentVersionId và revision với web. Không kỳ vọng editor tự push mọi thay đổi persisted tức thì.
3. Mobile **Run**. Đợi execution terminal; kiểm tra stdout/public tests. **Submit**; đợi judgment, ghi submissionId/verdict/score.
4. Web mở lịch sử bài nộp để thấy bản mobile vừa gửi. Tiếp tục sửa workspace; mở lại submission cũ và xác nhận source cũ không đổi.
5. Chạy bản sai, runtime-error và Sum ở case riêng. 409 conflict được thử bằng hai editor cùng baseRevision; giữ bản code cần lưu trước khi reload.

### 3. Lecturer và AI — 5–10 phút

1. Lecturer dashboard lọc student chính. Mobile sửa marker live-draft trong LAB đang LIVE; lecturer mở Live code. Saved source khác live draft.
2. Đưa mobile xuống nền >15s: live lease phải hết; saved source vẫn còn. Mở lại app và tải đúng workspace.
3. Xem assessment mới theo ID trong readiness. Code đúng hiện cho `INSUFFICIENT_EVIDENCE / NO_VERIFIABLE_TAXONOMY_MATCH`, provider `ollama`, model `qwen3:4b`; đây là trạng thái hợp lệ.
4. Có thể Run bounded-recursion và đợi assessment mới. Chỉ trình bày case khi thực sự có finding và referencecode/test đúng. Chưa có finding thì ghi chưa phát hiện; không dùng case E2E cũ để thay.
5. Case có thật: xem evidence, đóng modal bằng chuột, kiểm tra notification read receipt. Grouping hai student hiện BLOCKED; không tạo case giả cho slide.

### 4. Lịch, registrations, assistant/speech và Grafana — 5–10 phút

- Student chọn ngày11/12 trong Lịch: thấy buổi MANUAL10:00–11:30; coordinator xem cùng ID.
- Tạo registration mới với specialRequest `[MANUAL-20261211]`; coordinator chỉ xử lý record vừa tạo.
- Mobile Thêm → Trợ lý hướng dẫn: hỏi “Cách xem lịch học?”, đọc source/nhãn local-retrieval; thử TTS, dừng và rời màn.
- STT: người dùng tự bấm mic, tự quyết định cấp quyền rồi nói; text còn phải được sửa/kiểm tra và bấm Gửi. Cần xác nhận âm thanh thật, không coi test giả là chứng minh recognition.
- Mở Grafana, so thời gian vừa thao tác với log staging; xem CPU/RAM/disk và nhiệt độ. Các probe là local HTTP, không phải P95 người dùng hay kiểm tra tunnel public.

## Checklist đầy đủ và ghi bằng chứng

- [67 case theo nhóm và ưu tiên](manual-checklist.md).
- [CSV để điền Actual/Evidence](manual-checklist.csv).
- [Execution record hiện tại](execution-record.md).
- Chụp URL, role, ID tài nguyên, bước trước lỗi, expected/actual, HTTPstatus/code, giờICT; với CodePulse thêm revision, executionId/submissionId/assessmentId.
- P0 trước: login, host, LAB access, Save/Run/Submit, đồng bộ, role isolation. Sau đó đến P1 và P2. Ghi FAIL/BLOCKED riêng; không sửa status thànhPASS chỉ vì trang mở được.

## Các giới hạn cần nói rõ

- Grouping student2 chưa có membership ACTIVE/provisioned catalog entry. Login thành công không giải quyết điều kiện này.
- Web `/register-session` và profile từng có lỗi manual; có case riêng để tái hiện. Chưa sửa code các màn đó trong đợt setup này.
- Shared API còn thiếu session-requests, assistant server, TSSA, PATCH content/tutor-feedback. Trợ lý có local retrieval; library/chat/rating một phần là sample/local.
- iOS và STT tiếng nói thật chưa xác minh. Bản release APK nội bộ không phải bản đã phát hành store.
- Không chạy reset term, restore backup, phá checksum hay revoke account chính trên staging dùng chung. Dùng DB disposable cho các case này.
- Config Grafana đang áp dụng qua nhánh setup, được lưu trong PR; merge vào staging để các deploy sau tiếp tục giữ bộ metrics/dashboard mới.

## Nếu cần chuẩn bị lại từ đầu

Chỉ dùng sau khi đã xem manifest và hiểu rằng Save/Run/Submit smoke sẽ thêm hoạt động vào LAB dành riêng:

```powershell
node deploy/manual/prepare-demo.mjs --base-url https://CURRENT-HOST --run-smoke
```

Chạy mobile trên emulator nếu cần:

```powershell
Set-Location 'C:\disk D\SPM-mobile'
.\scripts\build-android.ps1 -ApiBaseUrl https://CURRENT-HOST
flutter install --debug -d emulator-5554
```

Mở app đã cài trong Medium Phone. Trên máy hiện tại app đã được cài; buổi sáng ưu tiên đổi host từ UI nếu URL thay đổi, thay vì cài lại làm mất dữ liệu cục bộ.

Nguồn nghiệp vụ: [Sprint5 fixes](../../sprint-5-manual-fixes.md), [AI issue detection](../../issue-detection.md), [admin operations](../../scrum-81-admin-operations-manual-test.md), [backup/report](../../scrum-82-manual-test.md), [term reset](../../scrum-83-term-reset-manual-test.md), và repository SPM-mobile tại `C:\disk D\SPM-mobile\docs\`.
