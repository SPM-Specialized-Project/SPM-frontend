# Chạy database/deploy qua Actions trên Debian 13

Luồng này nằm trong PR PostgreSQL và dùng các workflow deploy hiện có. Không cần SSH vào máy để chạy `npm ci`, tạo application database hay gọi import JSON cho mỗi release.

## Actions tự làm gì

1. Kiểm tra runner Debian 13, systemd, quyền Docker/Compose/Buildx và cloudflared.
2. Build frontend, sandbox và chạy test bằng Node 22 của `setup-node`.
3. Qua sudo/flock, cài service và lưu Node/npm vào runtime cố định trong `/opt/spm-frontend[-staging]/runtime`. npm được gọi bằng đúng Node này, không phụ thuộc PATH của sudo hoặc thư mục toolcache của runner.
4. Nếu chưa có DATABASE_URL, tạo PostgreSQL 17 riêng cho application. Credential được sinh một lần và giữ trên host; Gitea và dữ liệu của nó được giữ riêng.
5. Cài dependency cho release, chạy migration, kiểm tra import marker. Lần đầu, dừng backend cũ, lưu snapshot JSON rồi import transaction. Các lần sau bỏ qua JSON và dùng dữ liệu PostgreSQL hiện có.
6. Khởi động release mới và kiểm tra health local/public phải trả `storage: postgresql`.

| Môi trường | Compose project | Cổng loopback | Database/role | Host credential |
| --- | --- | --- | --- | --- |
| staging | spm-app-staging | 55433 | spm_staging | /srv/spm-application-db/staging/.env |
| main | spm-app-main | 55434 | spm_main | /srv/spm-application-db/main/.env |

Các file credential có quyền root-only; URL ứng dụng được lưu trong `/etc/spm-frontend/staging.env` hoặc `backend.env` với mode 0640, owner root:spm. Không cần thêm application DB password vào log hoặc PR. Nếu đã có DATABASE_URL ngoài managed stack, Actions giữ cấu hình đó; chỉ tự bootstrap external DB khi quản trị viên bật DATABASE_AUTO_BOOTSTRAP=true.

Service `spm-application-db-<environment>.service` và Docker restart policy giữ DB hoạt động sau reboot. Backend có dependency chờ DB. Snapshot lần chuyển đổi đầu được giữ trong `shared/database-migration/<timestamp>-<uuid>` để điều tra/khôi phục; không tự xóa dữ liệu cũ.

## Cách chạy trên runner thật

- Bật service GitHub Actions runner trên máy Debian. Trong Settings → Actions → Runners, máy phải online và có các label `self-hosted`, `linux`, `x64`, `debian-13`.
- Sau khi PR vào staging, mở workflow **Staging E2E Gate**, chọn **Run workflow → Branch: staging** để chạy luồng deploy hiện có. Workflow vẫn yêu cầu `RUNNER_STATUS_TOKEN`, Gitea credential và quyền sudo đã cấu hình trước đó. Giữ quy tắc main chỉ nhận promotion từ staging.
- Khi workflow mới đã được đưa vào nhánh mặc định qua promotion, có thể mở **Debian Runner Validation → Run workflow**, chọn ref muốn kiểm tra. GitHub chỉ đăng ký workflow_dispatch từ nhánh mặc định. Job kiểm tra host thật rồi chạy bộ release test cô lập; không đổi release đang phục vụ.

Ở PR, job **Debian 13 automated release path** cũng tự chạy. Job này chạy trên GitHub-hosted Ubuntu, bên trong container Debian 13. Nó dùng sudo thật, Node/npm thật, PostgreSQL thật và khởi động backend bằng user spm để kiểm tra HTTP. systemctl được mô phỏng trong container; kết quả đó không chứng minh service trên máy Debian thật đã được kiểm tra.

## Khi dữ liệu cũ không hợp lệ

Import chặn duplicate ID, thiếu bản ghi cha và backup hỏng. Hai orphan trong snapshot đang commit (`problem-2-v2`, `problem-draft-v1`) vẫn cần bản ghi cha từ nguồn dữ liệu thật nếu chúng cũng tồn tại trên host. Workflow báo lỗi thay vì bỏ dữ liệu hoặc tạo assignment giả.

Nếu import chưa commit và DB xác nhận điều đó, backend cũ được khởi động lại. Nếu import đã commit hoặc trạng thái commit chưa xác định, giữ `shared/database-cutover.lock`: systemd không cho release JSON cũ khởi động lại. Chạy lại release có PostgreSQL sau khi xử lý nguyên nhân. Không xóa guard để ép khởi động JSON khi DB đã nhận dữ liệu.

Host mới không có dữ liệu JSON sẽ khởi tạo bảng nghiệp vụ rỗng. Nếu cần demo trên host mới, quản trị viên có thể đặt `DATABASE_BOOTSTRAP_POLICY=demo-if-empty` trước lần bootstrap đầu; không seed đè lên DB đã có dữ liệu.

## Bằng chứng kiểm tra

Chạy từ checkout ở máy có Docker:

```sh
npm run deploy:test
node deploy/test/run-database-harness.mjs
```

Harness tạo project Compose với prefix riêng `spm-db-validation-*`, không mở cổng DB ra host và tự dọn project đó. Các trường hợp đã đưa vào test: lần đầu import/snapshot, sudo secure_path, login/autosave qua PostgreSQL, deploy lại không import JSON, dữ liệu mới còn nguyên, và import lỗi khôi phục service cũ. Credential ổn định, external DB, health bắt buộc PostgreSQL và xử lý commit bị gián đoạn có test riêng.

Tham khảo cơ chế chờ health: [Docker Compose startup order](https://docs.docker.com/compose/how-tos/startup-order).
