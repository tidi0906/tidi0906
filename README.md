# Tidi0906 — Nhật ký lên đường & Review xe

Web app cá nhân để lên kế hoạch chuyến đi (lịch trình theo ngày, bản đồ, dự toán chi phí) và viết bài đánh giá xe.

## Tính năng

**Kế hoạch đi chơi**

- Lịch trình nhiều ngày: gắn tag, giờ đi/đến, thời lượng, chi phí từng điểm
- Ghim chỗ ở làm điểm gốc; tìm địa điểm qua Geoapify, fallback Nominatim
- Vẽ tuyến đường theo từng ngày; khoảng cách/thời gian qua Geoapify, fallback OSRM, cuối cùng là haversine
- Dự toán chi phí: phòng khách sạn, chi phí khác (theo đoàn hoặc theo người), chi phí thực tế và chia tiền theo người trả
- Checklist đồ dùng, ảnh bìa chuyến đi

**Review xe**

- Thông số, ưu/nhược điểm, biểu đồ giá theo năm và theo tháng, doanh số
- Nhiều phiên bản (variant) cho mỗi mẫu xe, so sánh song song

## Công nghệ

| Lớp | Dùng gì |
|---|---|
| Framework | Next.js 16 (App Router) + React 19 |
| Ngôn ngữ | TypeScript (strict) |
| Giao diện | Tailwind CSS 4 |
| Bản đồ | Leaflet + Geoapify tiles, fallback OpenStreetMap/OSRM |
| Dữ liệu | Supabase Postgres, mỗi bản ghi là một JSONB blob |
| API | Next Route Handlers chạy server-side với service role key |

## Chạy ở máy

Yêu cầu Node 20+.

```bash
npm install
cp .env.example .env.local   # rồi điền các giá trị
npm run dev                  # http://localhost:3000
```

## Biến môi trường

| Biến | Bắt buộc | Lấy ở đâu |
|---|---|---|
| `SUPABASE_URL` | có | Supabase → Project Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | có | như trên. **Chỉ dùng ở server**, không thêm `NEXT_PUBLIC_` |
| `ADMIN_TOKEN` | có | tự sinh: `openssl rand -hex 32` |
| `ALLOW_RESET` | không (mặc định `false`) | đặt `true` ở local khi cần reset dữ liệu mẫu |
| `NEXT_GEOAPIFY_API_KEY` | không (fallback OSM/OSRM nếu thiếu) | https://myprojects.geoapify.com — **chỉ dùng ở server** qua `/api/geo` |

Mẫu đầy đủ trong [`.env.example`](.env.example). Repo không chứa file `.env.local` thật.

## Mô hình bảo mật

- Không đăng nhập, không tài khoản: ai có link đều **xem** được.
- Mọi thao tác ghi (`POST`/`PUT`/`DELETE`) yêu cầu header `x-admin-token` khớp `ADMIN_TOKEN`.
- `GET /api/trips` và `GET /api/reviews` mở công khai theo thiết kế.
- So sánh token bằng SHA-256 + `timingSafeEqual`; thiếu `ADMIN_TOKEN` trên server thì **từ chối toàn bộ** (fail-closed).
- Trình duyệt chỉ nhớ mã trong `sessionStorage` của tab hiện tại; đóng tab là mất. Bấm nút khoá trên thanh điều hướng để xoá ngay.
- `POST /api/reset` cần cả token và `ALLOW_RESET=true`, nếu không trả `404`.

## Reset dữ liệu mẫu

Mặc định tắt và đã ẩn khỏi giao diện. Muốn dùng ở local:

```bash
# trong .env.local
ALLOW_RESET=true

curl -X POST http://localhost:3000/api/reset -H "x-admin-token: <ADMIN_TOKEN>"
```

## Kiểm tra chất lượng

```bash
npm run lint
npx tsc --noEmit
npm run build
```

CI trên GitHub chạy `tsc` và `lint` cho mỗi push/PR.

## Hạn chế đã biết

- Ảnh bìa được nén rồi lưu base64 trong JSONB nên payload lớn khi có nhiều chuyến đi. Kế hoạch: chuyển sang Supabase Storage.
- Chưa có test tự động cho logic tính chi phí và lịch trình.
- `GET` mở nghĩa là dữ liệu chuyến đi ai có link cũng đọc được — đúng thiết kế, không phải sơ suất.

## Triển khai

Chạy được trên Vercel: thêm các biến môi trường ở trên vào Project Settings, giữ `ALLOW_RESET=false`.

## Giấy phép

Chưa chọn giấy phép, tức mặc định "all rights reserved": xem được nhưng không được tái sử dụng. Nếu muốn cho phép, thêm `LICENSE` (MIT là đơn giản nhất).