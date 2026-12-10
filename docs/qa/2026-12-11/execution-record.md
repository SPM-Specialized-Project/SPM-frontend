# Execution record — tối 10/12/2026, ICT

## Đã xác minh

- [Staging Actions 48567933618](https://github.com/SPM-Specialized-Project/SPM-frontend/actions/runs/48567933618) **success**, commit `2d721f0`: deploy Debian13, PostgreSQL ready, public web/Gitea health; **33 Playwright pass** cùng các suite native của run.
- [Observability 48569461105](https://github.com/SPM-Specialized-Project/SPM-frontend/actions/runs/48569461105) **success**. [Lần chỉnh bố cục 48572332904](https://github.com/SPM-Specialized-Project/SPM-frontend/actions/runs/48572332904) **success**. Promtool nhận config; scrape có node_memory_MemTotal_bytes. Dashboard đã mở trong browser có auth; datasource Loki và Prometheus đều query được.
- Quan sát Grafana khoảng21:39: CPU46%, RAM46.8%, disk87.9%, còn12.4GiB; backend/nginx production+staging, Gitea, Grafana, Ollama probes UP. Sensor core/package khoảng51–62°C tại mẫu đó. Đây là phép đo theo thời điểm, không phải dự báo sáng mai.
- API seed: login5account, PostgreSQL health, student401/403 theo scope, course/roster/schedule/submissions/registrations/admin health. Endpoint thiếu giữ404; không coi là tính năng đã hoàn thiện. Chi tiết ở manifest/readiness.
- LAB chính/Echo: Save, Run PUBLIC_TESTS **SUCCESS1/1**, Submit **COMPLETED, ACCEPTED100/100,2/2tests**. Submission `submission-439aa906-1742-4661-a0f5-c4668809e2fe`; source/hash/version trong manifest.
- LAB chính có practiceAccessOPEN cho2bài. LAB scheduled/expired có practiceAccessCLOSED. Lịch MANUAL10:00–11:30 ngày11/12 trả về cho student.
- Assessment mới của assignment MANUAL: provider `ollama`, model `qwen3:4b`, terminal `INSUFFICIENT_EVIDENCE / NO_VERIFIABLE_TAXONOMY_MATCH`. Code Echo đúng không có match trong taxonomy; không dùng kết quả này làm đánh giá độ chính xác AI.
- Web UI: student/lecturer login trong2context riêng. Student mở MANUAL/Echo, editor đọc đúng source đã seed. Lecturer mở MANUAL LAB với2bài. Chưa thực hiện toàn bộ67case UI.
- Medium Phone: khởi động lạnh sau khi snapshot bị kẹt offline, boot_completed1. App Android debug build/cài thành công; login student, tải3khóa, mở DSA LAB và Luyện code.
- [Mobile CI48570929173](https://github.com/Tung-Quan/SPM-mobile/actions/runs/48570929173) **success**: analyze, Flutter/backend tests và splitABI releaseAPK. Artifact `spm-mobile-apks-16-1-cd91df20fadaed3bf9341305074e28f58c7951b5`; URL compile lấy biến SPM_API_BASE_URL đã cập nhật.
- APK đã tải về `C:\Users\tungq\Downloads\SPM-demo-20261211\apks`: arm64-v8a21,962,820bytes; armeabi-v7a19,518,990bytes; x86_6423,446,595bytes.
- Local deploy suite27pass,1Windowsplatformskip. Compose config, bash syntax, workflowYAML, dashboardJSON và Node scripts parse thành công.

## Giới hạn

- 67case là checklist chuẩn bị, không phải67manualPASS. CSV để điền actual/evidence sau mỗi bước.
- Grouping2student cònBLOCKED; student2 thiếu ACTIVE membership/provisioned catalog. Không tạo case/group giả.
- Native spoken STT và chất lượng giọngđọc cần người dùng xác nhận; iOS chưa xác minh.
- Roster13: student/tutor trả200; lecturer@gmail.com trả403. Assignment policy CodePulse và rosterlegacy khác nhau.
- Grafana có404 của user-page-history; các query CPU/RAM/Loki hoạt động. Chưa sửa thành phần nội bộ Grafana này.
- Không reset term, restore shared DB, pháartifact hoặc revoke account chính.

Raw evidence: [manifest](data/manifest.json), [readiness](data/readiness.json). Chạy lại readiness buổi sáng và login lại vì phiên auth8giờ.
