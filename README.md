# TLU Lab

Ứng dụng đặt phòng thực hành và quản lý thiết bị. Sinh viên và giảng viên gửi đơn theo ca và xem lịch sử. Cán bộ duyệt đơn, bàn giao, thu hồi thiết bị và xác nhận phí phạt.

## Chạy local

Dùng Node.js 24 và pnpm 11, như cấu hình CI.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Mở [lịch mẫu](http://localhost:3000/demo) để xem giao diện với dữ liệu minh họa. Để sử dụng đầy đủ, tạo `.env.local` từ [tệp mẫu](.env.example), điền URI MongoDB Atlas và tạo `BETTER_AUTH_SECRET` bằng `openssl rand -hex 32`. MongoDB cần chạy dưới dạng replica set để sử dụng transaction.

Đặt `SEED_STAFF_EMAIL` (email chưa đăng ký) và `SEED_STAFF_PASSWORD` (từ 12 ký tự) trong `.env.local`, rồi chạy `pnpm seed` để tạo tài khoản cán bộ và danh mục mẫu. Đăng nhập tài khoản này để mở trang quản trị. Sinh viên và giảng viên tự đăng ký từ trang đăng nhập.

## Chạy với Docker

```sh
docker compose up -d --build --wait app
```

Mở [TLU Lab tại cổng 3100](http://localhost:3100). Container local đọc `.env.local` nếu có. Có thể đổi cổng host bằng biến `TLU_LAB_DOCKER_PORT`.

## Kiểm tra

```sh
pnpm typecheck
pnpm test
TLU_MONGO_TEST=1 pnpm test
pnpm build
```

Các kiểm thử tích hợp khởi động MongoDB tạm thời và có thể tải binary ở lần đầu. Thông tin nhận diện nằm trong [DESIGN.md](DESIGN.md).
