import type { CarReview, SalesHistoryItem, Trip } from './types';
import { calculatePlannedTotals } from './travel-helpers.ts';

export const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1200&q=80';

export const DEFAULT_TRIPS: Trip[] = [
  {
    id: 'trip-chongqing-chengdu',
    title: 'Khám phá Trùng Khánh & Thành Đô (4 Ngày 3 Đêm)',
    date: '12/12/2026 - 15/12/2026',
    cost: '16.800.000 VNĐ',
    image:
      'https://images.unsplash.com/photo-1513415277900-a62401e19be4?auto=format&fit=crop&w=1200&q=80',
    baseHotel: {
      name: 'Khách sạn Giải Phóng Bi (Jiefangbei)',
      displayName: 'Jiefangbei, Yuzhong, Trùng Khánh, Trung Quốc',
      lat: 29.5572,
      lon: 106.577,
    },
    places: [
      {
        id: 'pl-cq-1',
        name: 'Hồng Nhai Động (Hongyadong)',
        displayName: 'Hongyadong Folk Custom Scene Area, Chongqing',
        lat: 29.5628,
        lon: 106.5791,
        day: 'Ngày 1',
        distanceKm: 0.9,
        durationMin: 4,
        cost: 250000,
        rating: 4.8,
        note: 'Ngắm đèn lồng rực rỡ bên sông Gia Lăng lúc 19h30',
      },
      {
        id: 'pl-cq-2',
        name: 'Ga tàu điện xuyên nhà Liziba',
        displayName: 'Liziba Monorail Station, Chongqing',
        lat: 29.5533,
        lon: 106.5378,
        day: 'Ngày 2',
        distanceKm: 4.8,
        durationMin: 14,
        cost: 80000,
        rating: 4.7,
        note: 'Chụp ảnh góc nhìn từ đài quan sát tầng trệt',
      },
      {
        id: 'pl-cq-3',
        name: 'Phố cổ Từ Khí Khẩu (Ciqikou)',
        displayName: 'Ciqikou Ancient Town, Shapingba, Chongqing',
        lat: 29.5809,
        lon: 106.4503,
        day: 'Ngày 2',
        distanceKm: 14.5,
        durationMin: 26,
        cost: 350000,
        rating: 4.6,
        note: 'Thử bánh quai chèo & thưởng thức lẩu Tứ Xuyên',
      },
    ],
    itinerary: [
      'Ngày 1: Bay đến Trùng Khánh, nhận phòng khu Giải Phóng Bi. Tối dạo phố đi bộ và ngắm Hồng Nhai Động.',
      'Ngày 2: Tàu điện xuyên tòa nhà Liziba, check-in phố cổ Từ Khí Khẩu.',
    ],
    checklist: [
      { text: 'Hộ chiếu còn hạn trên 6 tháng & Visa Trung Quốc', done: true },
      { text: 'SIM 4G quốc tế / eSIM không bị chặn Google & FB', done: true },
      { text: 'Cài đặt Alipay & WeChat Pay liên kết thẻ Visa', done: false },
      { text: 'Áo giữ nhiệt, áo khoác phao chống gió', done: false },
      { text: 'Thuốc tiêu hóa (đề phòng đồ ăn cay dầu mỡ)', done: false },
      { text: 'Sạc dự phòng 20.000mAh & củ sạc chuyển đổi', done: true },
    ],
  },
  {
    id: 'trip-nanning-huunghi',
    title: 'Vi vu Nam Ninh qua cửa khẩu Hữu Nghị (4 Ngày 3 Đêm)',
    date: '02/01/2027 - 05/01/2027',
    cost: '7.900.000 VNĐ',
    image:
      'https://images.unsplash.com/photo-1508804185872-d7badad00f7d?auto=format&fit=crop&w=1200&q=80',
    baseHotel: {
      name: 'Khách sạn Chaoyang Square Nam Ninh',
      displayName: 'Chaoyang Square, Xingning, Nanning, China',
      lat: 22.817,
      lon: 108.32,
    },
    places: [
      {
        id: 'pl-nn-1',
        name: 'Công viên Thanh Tú Sơn',
        displayName: 'Qingxiu Mountain Scenic Spot, Nanning',
        lat: 22.7905,
        lon: 108.3878,
        day: 'Ngày 2',
        distanceKm: 8.5,
        durationMin: 18,
        cost: 150000,
        rating: 4.8,
        note: 'Đi xe điện tham quan tháp Long Tượng',
      },
      {
        id: 'pl-nn-2',
        name: 'Phố cổ Tam Ngõ Nhị',
        displayName: 'Sanjie Liangxiang Historical Block, Nanning',
        lat: 22.8152,
        lon: 108.3165,
        day: 'Ngày 2',
        distanceKm: 0.6,
        durationMin: 3,
        cost: 220000,
        rating: 4.7,
        note: 'Ăn bún ốc Liễu Châu & check-in kiến trúc cổ',
      },
      {
        id: 'pl-nn-3',
        name: 'Chợ đêm Trung Sơn',
        displayName: 'Zhongshan Road Night Market, Nanning',
        lat: 22.8108,
        lon: 108.3176,
        day: 'Ngày 3',
        distanceKm: 0.9,
        durationMin: 4,
        cost: 400000,
        rating: 4.6,
        note: 'Thiên đường hải sản nướng & đồ ăn vặt đêm',
      },
    ],
    itinerary: [
      'Ngày 1: Qua cửa khẩu Hữu Nghị, đi tàu cao tốc đến Nam Ninh.',
      'Ngày 2: Công viên Thanh Tú Sơn & Phố cổ Tam Ngõ Nhị.',
    ],
    checklist: [
      { text: 'Hộ chiếu / Giấy thông hành xuất nhập cảnh', done: true },
      { text: 'Tiền mặt Nhân Dân Tệ (khoảng 1.500 RMB)', done: false },
      { text: 'App dịch thuật giọng nói Offline (Google / Baidu)', done: true },
      { text: 'Giày sneaker êm chân để đi bộ nhiều', done: false },
    ],
  },
  {
    id: 'trip-ninhbinh-mocchau',
    title: 'Roadtrip Ninh Bình & Mộc Châu cuối tuần (2 Ngày 1 Đêm)',
    date: '21/11/2026 - 22/11/2026',
    cost: '3.200.000 VNĐ',
    image:
      'https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=1200&q=80',
    baseHotel: {
      name: 'Tam Cốc Homestay Ninh Bình',
      displayName: 'Tam Cốc - Bích Động, Hoa Lư, Ninh Bình, Việt Nam',
      lat: 20.2145,
      lon: 105.9367,
    },
    places: [
      {
        id: 'pl-nb-1',
        name: 'Hang Múa Ninh Bình',
        displayName: 'Hang Múa, Ninh Xuân, Hoa Lư, Ninh Bình',
        lat: 20.2312,
        lon: 105.9371,
        day: 'Ngày 1',
        distanceKm: 2.4,
        durationMin: 6,
        cost: 100000,
        rating: 4.8,
        note: 'Leo 486 bậc đá ngắm toàn cảnh Tam Cốc',
      },
      {
        id: 'pl-nb-2',
        name: 'Quần thể danh thắng Tràng An',
        displayName: 'Khu du lịch sinh thái Tràng An, Ninh Bình',
        lat: 20.2506,
        lon: 105.9182,
        day: 'Ngày 1',
        distanceKm: 5.2,
        durationMin: 11,
        cost: 250000,
        rating: 4.9,
        note: 'Đi thuyền tuyến 3 qua 3 hang & phim trường',
      },
      {
        id: 'pl-nb-3',
        name: 'Đồi chè Trái Tim Mộc Châu',
        displayName: 'Đồi chè Trái Tim, Nông trường Mộc Châu, Sơn La',
        lat: 20.8548,
        lon: 104.6968,
        day: 'Ngày 2',
        distanceKm: 185.0,
        durationMin: 245,
        cost: 150000,
        rating: 4.7,
        note: 'Săn sương sớm & chụp ảnh đồi chè',
      },
    ],
    itinerary: [
      'Ngày 1: Cao tốc Pháp Vân - Ninh Bình, ghé Hang Múa & Tràng An.',
      'Ngày 2: Săn mây đồi chè Trái Tim Mộc Châu.',
    ],
    checklist: [
      { text: 'Kiểm tra áp suất lốp, nước làm mát & gạt mưa xe', done: true },
      { text: 'Bằng lái xe, đăng ký xe & bảo hiểm bắt buộc', done: true },
      { text: 'Camera hành trình & giá đỡ điện thoại', done: true },
      { text: 'Áo gió chống sương mù cho buổi sáng trên đèo', done: false },
    ],
  },
];

export const DEFAULT_REVIEWS: CarReview[] = [
  {
    id: 'rev-hyundai-i10',
    name: 'Hyundai Grand i10 Sedan',
    year: 2025,
    segment: 'Sedan hạng A',
    engine: '1.2L',
    score: 8.2,
    image:
      'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=1200&q=80',
    hp: '83 HP',
    drivetrain: 'FWD (Cầu trước)',
    fuel: '5.4L/100km',
    price: '455 triệu VNĐ',
    chassis: {
      dimensions: '3.995 x 1.680 x 1.520 mm',
      wheelbase: '2.450 mm',
      clearance: '157 mm',
      weight: '980 kg',
      trunk: '402 lít',
    },
    fuelDetail: {
      combined: '5.4 L/100km',
      urban: '6.8 L/100km',
      highway: '4.6 L/100km',
    },
    features: [
      'Cốp sau rộng nhất phân khúc hạng A (402L)',
      'Cửa gió điều hòa hàng ghế sau & Cruise Control',
      'Màn hình cảm ứng 8 inch hỗ trợ Apple CarPlay / Android Auto',
    ],
    priceHistory: [
      {
        year: 2022,
        priceMillion: 455,
        note: 'Thế hệ mới, giữ giá ổn định',
        hp: '83 HP',
        fuel: '5.5L/100km',
        dimensions: '3.995 x 1.680 x 1.520 mm',
        features: 'Màn hình 8 inch, chưa có cân bằng điện tử bản tiêu chuẩn',
      },
      {
        year: 2023,
        priceMillion: 455,
        note: 'Giữ nguyên giá niêm yết',
        hp: '83 HP',
        fuel: '5.5L/100km',
        dimensions: '3.995 x 1.680 x 1.520 mm',
        features: 'Bổ sung cảm biến áp suất lốp TPMS',
      },
      {
        year: 2024,
        priceMillion: 455,
        note: 'Bản Facelift nâng cấp nhẹ ngoại thất',
        hp: '83 HP',
        fuel: '5.4L/100km',
        dimensions: '3.995 x 1.680 x 1.520 mm',
        features: 'Mặt ca-lăng mới, đèn LED ban ngày tạo hình sắc nét',
      },
      {
        year: 2025,
        priceMillion: 455,
        note: 'Thêm cân bằng điện tử ESC tiêu chuẩn',
        hp: '83 HP',
        fuel: '5.4L/100km',
        dimensions: '3.995 x 1.680 x 1.520 mm',
        features: 'ESC tiêu chuẩn, Cruise Control, 4 túi khí bản cao',
      },
    ],
    variants: [
      {
        name: '1.2 MT Tiêu chuẩn',
        price: '380 triệu',
        hp: '83 HP',
        engine: '1.2L Kappa',
        drivetrain: 'FWD',
        fuel: '5.2L/100km',
        highlight: 'Số sàn 5 cấp, tối ưu chi phí chạy dịch vụ',
      },
      {
        name: '1.2 AT Cao cấp',
        price: '455 triệu',
        hp: '83 HP',
        engine: '1.2L Kappa',
        drivetrain: 'FWD',
        fuel: '5.4L/100km',
        highlight: 'Số tự động 4 cấp, Cruise Control, 4 túi khí, nội thất da',
      },
    ],
    pros: [
      'Bán kính quay đầu nhỏ, luồn lách phố đông cực nhàn',
      'Chi phí bảo dưỡng và phụ tùng thuộc hàng rẻ nhất thị trường',
      'Không gian hàng ghế sau thoáng hơn đối thủ cùng hạng',
    ],
    cons: [
      'Động cơ 1.2L hơi đuối khi chở đủ tải leo dốc cao tốc',
      'Hộp số tự động 4 cấp chuyển số chưa thật sự mượt ở dải tốc cao',
    ],
    comment:
      'Lựa chọn thực dụng hàng đầu cho người mua xe lần đầu hoặc di chuyển hàng ngày trong đô thị. Vô lăng nhẹ, tầm quan sát thoáng và cốp sau đủ sức chứa hành lý cho cả gia đình cuối tuần.',
  },
  {
    id: 'rev-honda-city',
    name: 'Honda City RS',
    year: 2025,
    segment: 'Sedan hạng B',
    engine: '1.5L',
    score: 9.0,
    image:
      'https://images.unsplash.com/photo-1619767886558-efdc259cde1a?auto=format&fit=crop&w=1200&q=80',
    hp: '119 HP',
    drivetrain: 'FWD (Cầu trước)',
    fuel: '5.6L/100km',
    price: '569 triệu VNĐ',
    chassis: {
      dimensions: '4.580 x 1.748 x 1.467 mm',
      wheelbase: '2.600 mm',
      clearance: '134 mm',
      weight: '1.140 kg',
      trunk: '506 lít',
    },
    fuelDetail: {
      combined: '5.6 L/100km',
      urban: '7.1 L/100km',
      highway: '4.7 L/100km',
    },
    features: [
      'Gói an toàn chủ động Honda Sensing trên cả 3 phiên bản',
      'Phanh đĩa 4 bánh (bản RS & L) + Lẫy chuyển số thể thao',
      'Kết nối Honda Connect điều khiển xe từ xa qua điện thoại',
    ],
    priceHistory: [
      {
        year: 2022,
        priceMillion: 599,
        note: 'Bản RS chưa có Honda Sensing',
        hp: '119 HP',
        fuel: '5.7L/100km',
        dimensions: '4.553 x 1.748 x 1.467 mm',
        features: 'Phanh tang trống sau, chưa có Honda Sensing',
      },
      {
        year: 2023,
        priceMillion: 609,
        note: 'Nâng cấp Honda Sensing + phanh đĩa sau',
        hp: '119 HP',
        fuel: '5.6L/100km',
        dimensions: '4.580 x 1.748 x 1.467 mm',
        features: 'Full Honda Sensing, phanh đĩa 4 bánh, Honda Connect',
      },
      {
        year: 2024,
        priceMillion: 569,
        note: 'Điều chỉnh giảm 40 triệu tăng cạnh tranh',
        hp: '119 HP',
        fuel: '5.6L/100km',
        dimensions: '4.580 x 1.748 x 1.467 mm',
        features: 'Giữ nguyên trang bị, giá cực tốt',
      },
      {
        year: 2025,
        priceMillion: 569,
        note: 'Duy trì mức giá hấp dẫn nhất phân khúc B',
        hp: '119 HP',
        fuel: '5.6L/100km',
        dimensions: '4.580 x 1.748 x 1.467 mm',
        features: 'Honda Sensing tiêu chuẩn, 6 túi khí bản RS',
      },
    ],
    variants: [
      {
        name: 'City G (Tiêu chuẩn)',
        price: '499 triệu',
        hp: '119 HP',
        engine: '1.5L i-VTEC',
        drivetrain: 'FWD',
        fuel: '5.6L/100km',
        highlight: 'Honda Sensing, ghế nỉ, phanh tang trống sau',
      },
      {
        name: 'City L (Tầm trung)',
        price: '539 triệu',
        hp: '119 HP',
        engine: '1.5L i-VTEC',
        drivetrain: 'FWD',
        fuel: '5.6L/100km',
        highlight: 'Ghế da, điều hòa tự động, phanh đĩa 4 bánh, lẫy chuyển số',
      },
      {
        name: 'City RS (Thể thao)',
        price: '569 triệu',
        hp: '119 HP',
        engine: '1.5L i-VTEC',
        drivetrain: 'FWD',
        fuel: '5.6L/100km',
        highlight: 'Bodykit RS, đèn Full LED, 6 túi khí, Honda Connect',
      },
    ],
    pros: [
      'Động cơ 1.5L mạnh nhất phân khúc B, bứt tốc vượt xe tự tin',
      'Vô lăng phản hồi chính xác, cảm giác lái thể thao nhất nhóm',
      'Hàng ghế sau rộng rãi hàng đầu, có cửa gió điều hòa',
    ],
    cons: [
      'Cách âm hốc bánh trên mặt đường nhám vẫn còn hơi ồn',
      'Khoảng sáng gầm 134 mm hơi thấp khi leo lề cao',
    ],
    comment:
      'Honda City RS mang lại sự phấn khích hiếm thấy ở một chiếc sedan hạng B. Hộp số CVT giả lập cấp số kết hợp lẫy chuyển số sau vô lăng giúp những pha đổ đèo hoặc vượt xe trên cao tốc trở nên cực kỳ chủ động.',
  },
  {
    id: 'rev-kia-k3',
    name: 'Kia K3 1.6L Premium',
    year: 2025,
    segment: 'Sedan hạng C',
    engine: '1.6L',
    score: 8.7,
    image:
      'https://images.unsplash.com/photo-1555215695-3004980ad54e?auto=format&fit=crop&w=1200&q=80',
    hp: '126 HP',
    drivetrain: 'FWD (Cầu trước)',
    fuel: '6.5L/100km',
    price: '659 triệu VNĐ',
    chassis: {
      dimensions: '4.640 x 1.800 x 1.450 mm',
      wheelbase: '2.700 mm',
      clearance: '150 mm',
      weight: '1.265 kg',
      trunk: '502 lít',
    },
    fuelDetail: {
      combined: '6.5 L/100km',
      urban: '8.3 L/100km',
      highway: '5.4 L/100km',
    },
    features: [
      'Làm mát & sưởi ghế trước, nhớ 2 vị trí ghế lái',
      'Màn hình giải trí 10.25 inch, sạc không dây Qi',
      'Cửa sổ trời chỉnh điện & cốp mở điện thông minh',
    ],
    priceHistory: [
      {
        year: 2022,
        priceMillion: 689,
        note: 'Ra mắt bản 1.6 Premium nhiều option',
        hp: '126 HP',
        fuel: '6.6L/100km',
        dimensions: '4.640 x 1.800 x 1.450 mm',
        features: 'Màn hình 10.25 inch, sưởi/làm mát ghế',
      },
      {
        year: 2023,
        priceMillion: 664,
        note: 'Giảm giá kích cầu cuối năm',
        hp: '126 HP',
        fuel: '6.6L/100km',
        dimensions: '4.640 x 1.800 x 1.450 mm',
        features: 'Bổ sung cảm biến áp suất lốp hiển thị từng bánh',
      },
      {
        year: 2024,
        priceMillion: 659,
        note: 'Tối ưu giá bán cạnh tranh xe hạng B cao cấp',
        hp: '126 HP',
        fuel: '6.5L/100km',
        dimensions: '4.640 x 1.800 x 1.450 mm',
        features: 'Giữ nguyên full tiện nghi hạng C',
      },
      {
        year: 2025,
        priceMillion: 659,
        note: 'Ổn định giá, nhiều ưu đãi đại lý',
        hp: '126 HP',
        fuel: '6.5L/100km',
        dimensions: '4.640 x 1.800 x 1.450 mm',
        features: '6 túi khí, cửa sổ trời, nhớ ghế lái',
      },
    ],
    variants: [
      {
        name: 'K3 1.6 Luxury',
        price: '589 triệu',
        hp: '126 HP',
        engine: '1.6L Gamma',
        drivetrain: 'FWD',
        fuel: '6.5L/100km',
        highlight: 'Màn hình 8 inch, cửa sổ trời, 2 túi khí',
      },
      {
        name: 'K3 1.6 Premium',
        price: '659 triệu',
        hp: '126 HP',
        engine: '1.6L Gamma',
        drivetrain: 'FWD',
        fuel: '6.5L/100km',
        highlight: 'Màn 10.25 inch, làm mát ghế, 6 túi khí, nhớ ghế lái',
      },
      {
        name: 'K3 1.6 Turbo GT',
        price: '719 triệu',
        hp: '201 HP',
        engine: '1.6L Turbo GDi',
        drivetrain: 'FWD',
        fuel: '7.1L/100km',
        highlight:
          'Động cơ Turbo 201 HP, hộp số ly hợp kép 7 cấp, treo sau đa điểm',
      },
    ],
    pros: [
      'Option tiện nghi ngập tràn trong tầm giá hơn 600 triệu',
      'Ngoại hình trẻ trung, trục cơ sở 2.700 mm cực kỳ rộng rãi',
      'Hộp số tự động 6 cấp bền bỉ, sang số mượt mà',
    ],
    cons: [
      'Chưa có gói an toàn chủ động ADAS trên bản 1.6L',
      'Hệ thống treo sau thanh xoắn hơi nảy khi qua gờ lớn',
    ],
    comment:
      'Kia K3 là mẫu sedan hạng C có tỷ lệ giá/trang bị tốt nhất thị trường. Ngồi vào khoang lái cảm giác sang trọng, làm mát ghế cực hữu ích vào mùa hè Việt Nam.',
  },
  {
    id: 'rev-toyota-raize',
    name: 'Toyota Raize 1.0L Turbo',
    year: 2025,
    segment: 'SUV A/A+',
    engine: '1.0L Turbo',
    score: 8.4,
    image:
      'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=1200&q=80',
    hp: '98 HP',
    drivetrain: 'FWD (Cầu trước)',
    fuel: '5.6L/100km',
    price: '510 triệu VNĐ',
    chassis: {
      dimensions: '4.030 x 1.710 x 1.605 mm',
      wheelbase: '2.525 mm',
      clearance: '200 mm',
      weight: '1.035 kg',
      trunk: '369 lít',
    },
    fuelDetail: {
      combined: '5.6 L/100km',
      urban: '7.0 L/100km',
      highway: '4.8 L/100km',
    },
    features: [
      'Khoảng sáng gầm 200 mm leo vỉa hè, lội nước nhẹ tự tin',
      'Cảnh báo điểm mù BSM & Cảnh báo phương tiện cắt ngang sau RCTA',
      'Màn hình đa thông tin 7 inch tùy biến 4 giao diện',
    ],
    priceHistory: [
      {
        year: 2022,
        priceMillion: 527,
        note: 'Cháy hàng thời điểm đầu ra mắt',
        hp: '98 HP',
        fuel: '5.6L/100km',
        dimensions: '4.030 x 1.710 x 1.605 mm',
        features: '1.0 Turbo + hộp số D-CVT, BSM, RCTA',
      },
      {
        year: 2023,
        priceMillion: 552,
        note: 'Tăng giá nhẹ theo tỷ giá nhập khẩu',
        hp: '98 HP',
        fuel: '5.6L/100km',
        dimensions: '4.030 x 1.710 x 1.605 mm',
        features: 'Nâng cấp chuẩn khí thải Euro 5',
      },
      {
        year: 2024,
        priceMillion: 498,
        note: 'Giảm giá mạnh đầu năm xuống dưới 500tr',
        hp: '98 HP',
        fuel: '5.6L/100km',
        dimensions: '4.030 x 1.710 x 1.605 mm',
        features: 'Bổ sung tùy chọn màu sơn mới',
      },
      {
        year: 2025,
        priceMillion: 510,
        note: 'Giá ổn định bản 2 tông màu',
        hp: '98 HP',
        fuel: '5.6L/100km',
        dimensions: '4.030 x 1.710 x 1.605 mm',
        features: '6 túi khí, lẫy chuyển số, BSM & RCTA',
      },
    ],
    variants: [
      {
        name: 'Raize 1.0 Turbo (1 tông màu)',
        price: '498 triệu',
        hp: '98 HP',
        engine: '1.0L Turbo',
        drivetrain: 'FWD',
        fuel: '5.6L/100km',
        highlight: 'Đầy đủ 6 túi khí, BSM, RCTA, đèn Full LED',
      },
      {
        name: 'Raize 1.0 Turbo (2 tông màu)',
        price: '510 triệu',
        hp: '98 HP',
        engine: '1.0L Turbo',
        drivetrain: 'FWD',
        fuel: '5.6L/100km',
        highlight: 'Nóc sơn đen thể thao, nội thất phối viền đỏ',
      },
    ],
    pros: [
      'Gầm cao 200 mm nhưng kích thước nhỏ gọn cực dễ đỗ xe',
      'Động cơ 1.0L Turbo mô-men xoắn 140 Nm bốc ở dải tua thấp',
      'Cốp sau 2 tầng linh hoạt, không gian trần xe cao thoáng',
    ],
    cons: [
      'Động cơ 3 xi-lanh hơi rung nhẹ khi nổ garanty',
      'Ghế bọc da pha nỉ, vật liệu táp-lô chủ yếu là nhựa cứng',
    ],
    comment:
      'Chiếc SUV đô thị đúng nghĩa cho phố Việt Nam. Gầm cao thoáng mắt giúp tự tin vượt đường ngập nhẹ, trong khi hộp số D-CVT truyền động bánh răng ở tốc độ cao giúp xe chạy cao tốc khá tiết kiệm.',
  },
  {
    id: 'rev-vinfast-vf6',
    name: 'VinFast VF 6 Plus',
    year: 2025,
    segment: 'SUV B/B+',
    engine: 'Motor điện',
    score: 9.2,
    image:
      'https://images.unsplash.com/photo-1617788138017-80ad40651399?auto=format&fit=crop&w=1200&q=80',
    hp: '201 HP',
    drivetrain: 'FWD (Cầu trước)',
    fuel: '14.5 kWh/100km',
    price: '749 triệu VNĐ',
    chassis: {
      dimensions: '4.238 x 1.820 x 1.594 mm',
      wheelbase: '2.730 mm',
      clearance: '170 mm',
      weight: '1.680 kg',
      trunk: '350 lít',
    },
    fuelDetail: {
      combined: '14.5 kWh/100km (~460 km/lần sạc)',
      urban: '12.8 kWh/100km',
      highway: '16.5 kWh/100km',
    },
    features: [
      'Động cơ điện 201 HP / 310 Nm mạnh vượt trội phân khúc B',
      'Hệ thống treo sau đa điểm (Multi-link) cực kỳ êm ái',
      'Gói ADAS cấp độ 2 + Trợ lý ảo tiếng Việt ViVi & HUD kính lái',
    ],
    priceHistory: [
      {
        year: 2023,
        priceMillion: 765,
        note: 'Mở bán bản thuê pin / kèm pin',
        hp: '201 HP',
        fuel: '14.8 kWh/100km',
        dimensions: '4.238 x 1.820 x 1.594 mm',
        features: 'Pin LFP 59.6 kWh, màn hình 12.9 inch',
      },
      {
        year: 2024,
        priceMillion: 749,
        note: 'Cập nhật phần mềm ADAS mượt mà hơn',
        hp: '201 HP',
        fuel: '14.5 kWh/100km',
        dimensions: '4.238 x 1.820 x 1.594 mm',
        features: 'Tối ưu quản lý nhiệt pin & phanh tái sinh',
      },
      {
        year: 2025,
        priceMillion: 749,
        note: 'Chính sách bán kèm pin & miễn phí sạc',
        hp: '201 HP',
        fuel: '14.5 kWh/100km',
        dimensions: '4.238 x 1.820 x 1.594 mm',
        features: 'Tích hợp sẵn pin, 8 túi khí bản Plus',
      },
    ],
    variants: [
      {
        name: 'VF 6 Eco',
        price: '689 triệu',
        hp: '174 HP',
        engine: 'Motor điện 59.6 kWh',
        drivetrain: 'FWD',
        fuel: '13.9 kWh/100km',
        highlight: 'Tầm hoạt động ~480 km (NEDC), mâm 17 inch, 4 túi khí',
      },
      {
        name: 'VF 6 Plus',
        price: '749 triệu',
        hp: '201 HP',
        engine: 'Motor điện 59.6 kWh',
        drivetrain: 'FWD',
        fuel: '14.5 kWh/100km',
        highlight: '201 HP, HUD, ADAS đầy đủ, mâm 19 inch, 8 túi khí',
      },
    ],
    pros: [
      'Tăng tốc tức thì không độ trễ, bỏ xa xe xăng cùng tầm giá',
      'Trục cơ sở 2.730 mm ngang xe hạng C, treo sau đa điểm rất đầm',
      'Chi phí năng lượng và bảo dưỡng định kỳ siêu rẻ',
    ],
    cons: [
      'Cốp sau 350 lít ở mức vừa đủ, không quá rộng cho chuyến đi dài',
      'Chưa có màn hình sau vô lăng (xem tốc độ qua HUD hoặc màn trung tâm)',
    ],
    comment:
      'VF 6 Plus là điểm sáng lớn nhất phân khúc SUV hạng B. Lực kéo 310 Nm ngay từ vòng tua 0 kết hợp trọng tâm thấp của bộ pin đặt sàn giúp xe vào cua chắc nịch và tăng tốc cực phấn khích.',
  },
  {
    id: 'rev-kia-seltos',
    name: 'Kia Seltos 1.4L Turbo',
    year: 2024,
    segment: 'SUV B/B+',
    engine: '1.4L',
    score: 8.6,
    image:
      'https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?auto=format&fit=crop&w=1200&q=80',
    hp: '138 HP',
    drivetrain: 'FWD (Cầu trước)',
    fuel: '6.3L/100km',
    price: '719 triệu VNĐ',
    chassis: {
      dimensions: '4.365 x 1.800 x 1.645 mm',
      wheelbase: '2.610 mm',
      clearance: '190 mm',
      weight: '1.310 kg',
      trunk: '433 lít',
    },
    fuelDetail: {
      combined: '6.3 L/100km',
      urban: '8.0 L/100km',
      highway: '5.3 L/100km',
    },
    features: [
      'Hộp số ly hợp kép 7 cấp DCT sang số nhanh, thể thao',
      'Màn hình kép nối liền 10.25 inch hiện đại',
      'Làm mát hàng ghế trước & 3 chế độ địa hình (Snow/Mud/Sand)',
    ],
    priceHistory: [
      {
        year: 2022,
        priceMillion: 749,
        note: 'Bản 1.4 Turbo Premium bán chạy nhất',
        hp: '138 HP',
        fuel: '6.4L/100km',
        dimensions: '4.315 x 1.800 x 1.645 mm',
        features: 'Màn hình 10.25 inch, làm mát ghế',
      },
      {
        year: 2023,
        priceMillion: 719,
        note: 'Giảm giá cạnh tranh với Creta & Xforce',
        hp: '138 HP',
        fuel: '6.3L/100km',
        dimensions: '4.315 x 1.800 x 1.645 mm',
        features: 'Cập nhật logo Kia mới & phanh tay điện tử',
      },
      {
        year: 2024,
        priceMillion: 719,
        note: 'New Seltos dài hơn 50 mm, thêm ADAS',
        hp: '138 HP',
        fuel: '6.3L/100km',
        dimensions: '4.365 x 1.800 x 1.645 mm',
        features: 'Màn hình kép, phanh tay điện tử Auto Hold, ADAS',
      },
    ],
    variants: [
      {
        name: 'Seltos 1.5 AT',
        price: '599 triệu',
        hp: '113 HP',
        engine: '1.5L hút khí tự nhiên',
        drivetrain: 'FWD',
        fuel: '6.1L/100km',
        highlight: 'Hộp số IVT êm ái, phanh tay điện tử, màn 8 inch',
      },
      {
        name: 'Seltos 1.4 Turbo GT-Line',
        price: '719 triệu',
        hp: '138 HP',
        engine: '1.4L Kappa T-GDi',
        drivetrain: 'FWD',
        fuel: '6.3L/100km',
        highlight: '7DCT thể thao, màn hình kép, làm mát ghế, ADAS',
      },
    ],
    pros: [
      'Thiết kế vuông vức nam tính, khoảng sáng gầm 190 mm ấn tượng',
      'Cốp sau 433 lít rộng rãi hàng đầu phân khúc SUV-B',
      'Động cơ 1.4 Turbo bốc ở dải tốc độ trung bình',
    ],
    cons: [
      'Hộp số DCT hơi khựng nhẹ khi bò chậm trong kẹt xe',
      'Hệ thống treo thiết lập hơi cứng theo hướng thể thao',
    ],
    comment:
      'Kia Seltos 1.4L Turbo hợp với những ai thích ngoại hình cứng cáp và cảm giác tăng tốc dứt khoát của động cơ tăng áp kết hợp hộp số ly hợp kép.',
  },
  {
    id: 'rev-corolla-cross',
    name: 'Toyota Corolla Cross 1.8V',
    year: 2025,
    segment: 'SUV B/B+',
    engine: '1.8L',
    score: 8.9,
    image:
      'https://images.unsplash.com/photo-1580273916550-e323be2ae537?auto=format&fit=crop&w=1200&q=80',
    hp: '138 HP',
    drivetrain: 'FWD (Cầu trước)',
    fuel: '6.8L/100km',
    price: '820 triệu VNĐ',
    chassis: {
      dimensions: '4.460 x 1.825 x 1.620 mm',
      wheelbase: '2.640 mm',
      clearance: '161 mm',
      weight: '1.385 kg',
      trunk: '440 lít',
    },
    fuelDetail: {
      combined: '6.8 L/100km',
      urban: '8.7 L/100km',
      highway: '5.6 L/100km',
    },
    features: [
      'Nền tảng khung gầm TNGA toàn cầu siêu cứng vững',
      'Trần kính toàn cảnh chỉnh điện (bản Facelift 2024-2025)',
      'Gói an toàn Toyota Safety Sense + Camera 360 độ',
    ],
    priceHistory: [
      {
        year: 2022,
        priceMillion: 846,
        note: 'Nhập khẩu Thái Lan, bán chạy top đầu',
        hp: '138 HP',
        fuel: '7.0L/100km',
        dimensions: '4.460 x 1.825 x 1.620 mm',
        features: 'Toyota Safety Sense, phanh chân đạp',
      },
      {
        year: 2023,
        priceMillion: 860,
        note: 'Nâng cấp màn hình 9 inch kết nối không dây',
        hp: '138 HP',
        fuel: '6.9L/100km',
        dimensions: '4.460 x 1.825 x 1.620 mm',
        features: 'Cổng sạc Type-C, màn hình lớn hơn',
      },
      {
        year: 2024,
        priceMillion: 820,
        note: 'Facelift giảm 40 triệu, thêm phanh tay điện tử',
        hp: '138 HP',
        fuel: '6.8L/100km',
        dimensions: '4.460 x 1.825 x 1.620 mm',
        features: 'Lưới tản nhiệt mới, phanh tay điện tử, trần kính',
      },
      {
        year: 2025,
        priceMillion: 820,
        note: 'Giữ nguyên giá niêm yết, bền bỉ giữ giá',
        hp: '138 HP',
        fuel: '6.8L/100km',
        dimensions: '4.460 x 1.825 x 1.620 mm',
        features: 'Màn hình 10.1 inch, đồng hồ kỹ thuật số 12.3 inch',
      },
    ],
    variants: [
      {
        name: 'Corolla Cross 1.8V (Xăng)',
        price: '820 triệu',
        hp: '138 HP',
        engine: '1.8L 2ZR-FE',
        drivetrain: 'FWD',
        fuel: '6.8L/100km',
        highlight: 'Động cơ 1.8L bền bỉ, TSS, trần kính, cốp điện đá cốp',
      },
      {
        name: 'Corolla Cross 1.8HEV (Hybrid)',
        price: '905 triệu',
        hp: '170 HP (tổng)',
        engine: '1.8L Hybrid',
        drivetrain: 'FWD',
        fuel: '3.7L/100km',
        highlight: 'Siêu tiết kiệm 3.7L/100km, chạy điện êm ái trong phố',
      },
    ],
    pros: [
      'Khung gầm TNGA đầm chắc, cân bằng giữa êm ái và ổn định',
      'Động cơ 1.8L cực kỳ lành tính, thanh khoản và giữ giá rất cao',
      'Trang bị đủ phanh tay điện tử, Auto Hold, cốp rảnh tay',
    ],
    cons: [
      'Tăng tốc ở dải tốc độ cao trên 100 km/h khá hiền hòa',
      'Tầm giá 820 triệu tiệm cận các mẫu SUV hạng C',
    ],
    comment:
      'Bản nâng cấp 2024-2025 đã khắc phục hoàn toàn điểm yếu phanh chân trước đây. Cảm giác lái nhẹ nhàng, tầm nhìn tốt và độ tin cậy tuyệt đối cho gia đình.',
  },
  {
    id: 'rev-mazda-cx5',
    name: 'Mazda CX-5 2.0L Premium',
    year: 2025,
    segment: 'SUV C',
    engine: '2.0L',
    score: 9.3,
    image:
      'https://images.unsplash.com/photo-1606664515524-ed2f786a0bd6?auto=format&fit=crop&w=1200&q=80',
    hp: '154 HP',
    drivetrain: 'FWD / AWD',
    fuel: '7.1L/100km',
    price: '829 triệu VNĐ',
    chassis: {
      dimensions: '4.590 x 1.845 x 1.680 mm',
      wheelbase: '2.700 mm',
      clearance: '200 mm',
      weight: '1.520 kg',
      trunk: '442 lít',
    },
    fuelDetail: {
      combined: '7.1 L/100km',
      urban: '9.2 L/100km',
      highway: '5.8 L/100km',
    },
    features: [
      'Công nghệ kiểm soát gia tốc G-Vectoring Control Plus (GVC Plus)',
      'Hệ thống âm thanh 10 loa Bose + Màn hình HUD kính lái',
      'Gói an toàn chủ động i-Activsense + Camera 360 độ sắc nét',
    ],
    priceHistory: [
      {
        year: 2022,
        priceMillion: 919,
        note: 'Thế hệ 6.5 giá trên 900 triệu',
        hp: '154 HP',
        fuel: '7.3L/100km',
        dimensions: '4.550 x 1.840 x 1.680 mm',
        features: '10 loa Bose, HUD, i-Activsense',
      },
      {
        year: 2023,
        priceMillion: 829,
        note: 'New CX-5 giảm giá sốc gây bão phân khúc C',
        hp: '154 HP',
        fuel: '7.1L/100km',
        dimensions: '4.590 x 1.845 x 1.680 mm',
        features: 'Chiều dài tăng 40 mm, thêm 2 gói Sport & Exclusive',
      },
      {
        year: 2024,
        priceMillion: 829,
        note: 'Duy trì ngôi vương doanh số SUV-C',
        hp: '154 HP',
        fuel: '7.1L/100km',
        dimensions: '4.590 x 1.845 x 1.680 mm',
        features: 'GVC Plus, sưởi/làm mát ghế, cốp điện',
      },
      {
        year: 2025,
        priceMillion: 829,
        note: 'Giá 749 - 869 triệu tùy phiên bản',
        hp: '154 HP',
        fuel: '7.1L/100km',
        dimensions: '4.590 x 1.845 x 1.680 mm',
        features: 'Full i-Activsense, kính cách âm 2 lớp hàng trước',
      },
    ],
    variants: [
      {
        name: 'CX-5 2.0L Deluxe',
        price: '749 triệu',
        hp: '154 HP',
        engine: '2.0L SkyActiv-G',
        drivetrain: 'FWD',
        fuel: '7.1L/100km',
        highlight: 'GVC Plus, 6 túi khí, màn 8 inch, điều hòa 2 vùng',
      },
      {
        name: 'CX-5 2.0L Luxury',
        price: '789 triệu',
        hp: '154 HP',
        engine: '2.0L SkyActiv-G',
        drivetrain: 'FWD',
        fuel: '7.1L/100km',
        highlight: 'Thêm 10 loa Bose, cốp điện, cảnh báo điểm mù BSM',
      },
      {
        name: 'CX-5 2.0L Premium Active',
        price: '829 triệu',
        hp: '154 HP',
        engine: '2.0L SkyActiv-G',
        drivetrain: 'FWD',
        fuel: '7.1L/100km',
        highlight: 'Full i-Activsense, HUD, Camera 360, làm mát ghế',
      },
      {
        name: 'CX-5 2.0L Premium Exclusive',
        price: '869 triệu',
        hp: '154 HP',
        engine: '2.0L SkyActiv-G',
        drivetrain: 'AWD',
        fuel: '7.4L/100km',
        highlight: 'Da Nappa nâu, sưởi vô lăng, sưởi ghế sau',
      },
    ],
    pros: [
      'Thiết kế Kodo sang trọng vượt thời gian, nội thất hoàn thiện rất cao',
      'Cảm giác vô lăng và chân ga thật tay nhất nhóm SUV-C phổ thông',
      'Mức giá quá hời so với trang bị 10 loa Bose và i-Activsense',
    ],
    cons: [
      'Hàng ghế sau hơi đứng lưng, không gian để chân ở mức vừa phải',
      'Bản 2.0L phù hợp đi êm ái hơn là chạy gắt tốc độ cao',
    ],
    comment:
      'Mazda CX-5 vẫn là chuẩn mực về thẩm mỹ và trải nghiệm người lái trong phân khúc SUV hạng C. Hệ thống GVC Plus giúp xe vào cua mượt mà, hạn chế văng ngang rất rõ rệt.',
  },
];

export const DEFAULT_EXTRA_META: Record<
  string,
  { country: string; salesHistory: SalesHistoryItem[] }
> = {
  'rev-hyundai-i10': {
    country: 'Việt Nam',
    salesHistory: [
      { year: 2022, units: 10752, note: 'Dẫn đầu phân khúc xe hạng A' },
      { year: 2023, units: 7944, note: 'Giữ vững vị trí top đầu nhóm A' },
      { year: 2024, units: 5831, note: 'Cạnh tranh mạnh từ SUV-A' },
      { year: 2025, units: 6150, note: 'Ổn định nhờ bản nâng cấp mới' },
    ],
  },
  'rev-honda-city': {
    country: 'Việt Nam',
    salesHistory: [
      { year: 2022, units: 14696, note: 'Top 3 sedan hạng B bán chạy' },
      { year: 2023, units: 9894, note: 'Tăng trưởng tốt sau bản Sensing' },
      { year: 2024, units: 10500, note: 'Bùng nổ cuối năm nhờ giảm giá' },
      { year: 2025, units: 11200, note: 'Giữ phong độ top đầu phân khúc' },
    ],
  },
  'rev-kia-k3': {
    country: 'Việt Nam',
    salesHistory: [
      { year: 2022, units: 11404, note: 'Vua doanh số sedan hạng C' },
      { year: 2023, units: 3206, note: 'Thị trường chuyển dịch sang SUV' },
      { year: 2024, units: 3650, note: 'Phục hồi nhẹ nhờ giá tốt' },
      { year: 2025, units: 3900, note: 'Dẫn đầu nhóm sedan C phổ thông' },
    ],
  },
  'rev-toyota-raize': {
    country: 'Indonesia',
    salesHistory: [
      { year: 2022, units: 6900, note: 'Cháy hàng nhập khẩu Indonesia' },
      { year: 2023, units: 4546, note: 'Ổn định nguồn cung nhập khẩu' },
      { year: 2024, units: 5120, note: 'Tăng trưởng nhờ giảm giá dưới 500tr' },
      { year: 2025, units: 5400, note: 'Bền bỉ trong nhóm SUV-A' },
    ],
  },
  'rev-vinfast-vf6': {
    country: 'Việt Nam',
    salesHistory: [
      { year: 2023, units: 2850, note: 'Bắt đầu bàn giao cuối năm' },
      { year: 2024, units: 11400, note: 'Bùng nổ phân khúc SUV-B thuần điện' },
      { year: 2025, units: 16800, note: 'Top đầu doanh số xe điện đô thị' },
    ],
  },
  'rev-kia-seltos': {
    country: 'Việt Nam',
    salesHistory: [
      { year: 2022, units: 12398, note: 'Top đầu SUV đô thị cỡ B' },
      { year: 2023, units: 9663, note: 'Cạnh tranh quyết liệt với Creta' },
      { year: 2024, units: 6820, note: 'Ra mắt bản New Seltos nâng cấp' },
      { year: 2025, units: 7450, note: 'Giữ thị phần ổn định nhóm B' },
    ],
  },
  'rev-corolla-cross': {
    country: 'Thái Lan',
    salesHistory: [
      { year: 2022, units: 21473, note: 'Mẫu xe bán chạy nhất của Toyota VN' },
      { year: 2023, units: 10485, note: 'Dẫn đầu nhóm crossover B+/C-' },
      { year: 2024, units: 7650, note: 'Ra mắt bản Facelift 2024' },
      { year: 2025, units: 8900, note: 'Bản Hybrid tăng tỷ trọng mạnh' },
    ],
  },
  'rev-mazda-cx5': {
    country: 'Việt Nam',
    salesHistory: [
      { year: 2022, units: 12700, note: 'Top đầu phân khúc SUV hạng C' },
      { year: 2023, units: 16808, note: 'Kỷ lục doanh số sau đợt giảm giá' },
      { year: 2024, units: 14781, note: 'Ngôi vương phân khúc C năm thứ 2' },
      { year: 2025, units: 15900, note: 'Tiếp tục dẫn đầu thị phần SUV-C' },
    ],
  },
};

export function hydrateTripDefaults(
  trip: Trip | null | undefined,
  options: { seed?: boolean } = { seed: true }
): Trip {
  const safeTrip =
    trip && typeof trip === 'object' && !Array.isArray(trip)
      ? structuredClone(trip)
      : ({} as Trip);
  const shouldSeed = options.seed !== false;
  const def = shouldSeed
    ? DEFAULT_TRIPS.find((d) => d.id === safeTrip.id)
    : undefined;
  const next: Trip = { ...safeTrip };
  if (shouldSeed && !next.baseHotel && def?.baseHotel) {
    next.baseHotel = structuredClone(def.baseHotel);
  }
  if (!Array.isArray(next.places)) {
    next.places = shouldSeed && def?.places ? structuredClone(def.places) : [];
  }
  if (!Array.isArray(next.checklist)) {
    next.checklist = [];
  }
  if (!Array.isArray(next.itinerary)) {
    next.itinerary = [];
  }
  const { grandTotal } = calculatePlannedTotals(next);
  if (grandTotal > 0) {
    next.cost = `${grandTotal.toLocaleString('vi-VN')} VNĐ`;
  }
  return next;
}

export function hydrateReviewDefaults(
  rev: CarReview | null | undefined,
  options: { seed?: boolean } = { seed: true }
): CarReview {
  const safeRev =
    rev && typeof rev === 'object' && !Array.isArray(rev)
      ? structuredClone(rev)
      : ({} as CarReview);
  const shouldSeed = options.seed !== false;
  const meta =
    shouldSeed && safeRev.id && Object.hasOwn(DEFAULT_EXTRA_META, safeRev.id)
      ? DEFAULT_EXTRA_META[safeRev.id]
      : undefined;
  const next: CarReview = { ...safeRev };
  if (next.year !== undefined) {
    next.year = Number(next.year) || 2025;
  }
  if (Array.isArray(next.priceHistory)) {
    next.priceHistory = next.priceHistory.map((h) => ({
      ...h,
      year: Number(h.year) || next.year || 2025,
    }));
  }
  if (Array.isArray(next.salesHistory)) {
    next.salesHistory = next.salesHistory.map((h) => ({
      ...h,
      year: Number(h.year) || next.year || 2025,
    }));
  }
  if (shouldSeed && !next.country) {
    next.country = meta ? meta.country : 'Việt Nam';
  }
  if (
    shouldSeed &&
    (!Array.isArray(next.salesHistory) || next.salesHistory.length === 0)
  ) {
    if (meta?.salesHistory) {
      next.salesHistory = structuredClone(meta.salesHistory);
    } else {
      const yr = Number(next.year) || 2025;
      next.salesHistory = [
        { year: yr - 2, units: 4200, note: 'Giai đoạn đầu ra mắt' },
        { year: yr - 1, units: 5600, note: 'Tăng trưởng ổn định' },
        { year: yr, units: 6400, note: 'Doanh số ước tính hiện tại' },
      ];
    }
  }
  return next;
}
