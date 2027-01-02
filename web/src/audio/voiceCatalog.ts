import { VIETNAMESE_LETTERS, WORD_PUZZLES } from '../data/vietnameseLetters';
import { VIETNAMESE_NUMBERS } from '../data/mathLogicData';
import { BONDING_CARDS } from '../data/familyData';

export interface VoiceClipSpec {
  id: string;
  text: string;
}

const CORE_PROMPTS: VoiceClipSpec[] = [
  // Phòng Đồ Chơi Montessori v5.0.0 (Southern Vietnamese - vi-VN-HoaiMyNeural)
  {
    id: 'pok_shelf_welcome',
    text: 'Chào con đến phòng đồ chơi gỗ! Thích món nào, con chạm vô chơi tự nhiên nha!',
  },
  {
    id: 'pok_toy_marble',
    text: 'Máy bi gỗ kỳ diệu! Con xoay máng gỗ rồi thả bi nghe chuông ngân nha!',
  },
  {
    id: 'pok_toy_busy',
    text: 'Bảng bận rộn nè! Con bật công tắc, quay bánh răng, kéo khóa khám phá nha!',
  },
  {
    id: 'pok_toy_blobs',
    text: 'Dàn nhạc đốm mềm! Con kéo giãn các bạn đốm hoặc cắm ghim gỗ sáng tác nhạc vui nha!',
  },
  {
    id: 'pok_toy_tangram',
    text: 'Tranh ghép hình gỗ! Con kéo các khối gỗ vào khung hình, hoặc sang bảng hoa đối xứng sáng tạo nha!',
  },
  {
    id: 'pok_symmetry_intro',
    text: 'Hoa gỗ đối xứng! Con chọn hình và màu rồi chạm vẽ hoa văn tuyệt đẹp nha!',
  },
  {
    id: 'pok_toy_blocks',
    text: 'Khối gỗ chữ và số! Con xếp tháp, tô chữ cái hoặc đặt số lên cân gỗ nha!',
  },
  // Đảo Khủng Long Mở (Montessori Pok Pok Dinosaurs v5.4.0)
  {
    id: 'pok_toy_dino_island',
    text: 'Đảo Khủng Long kỳ thú! Con vẽ đường dẫn các bạn khủng long đi chơi, ấp trứng và khám phá núi lửa nha!',
  },
  {
    id: 'dino_hatch',
    text: 'Tách tách! Ôi, bạn khủng long con vừa nở ra dễ thương quá nè!',
  },
  {
    id: 'dino_volcano',
    text: 'Ù ù! Núi lửa thức giấc phun dung nham rồi, các bạn khủng long né ra nha!',
  },
  {
    id: 'dino_tar',
    text: 'Ui da, hố nhựa đường dính quá! Con vẽ đường giúp bạn bước ra nha!',
  },
  {
    id: 'dino_cave',
    text: 'Ú òa! Bạn khủng long chui hang xuyên qua bên kia núi rồi nè!',
  },
  {
    id: 'dino_sea',
    text: 'Oa! Bạn khủng long biển ngoi lên chào con kìa!',
  },
  {
    id: 'dino_rain',
    text: 'Mưa rào mát quá, cỏ cây hoa lá xanh tươi nở rộ luôn nè!',
  },
  {
    id: 'dino_night',
    text: 'Trời tối có đom đóm rồi, các bạn khủng long cuộn tròn đi ngủ nha!',
  },
  {
    id: 'dino_fossil',
    text: 'Tuyệt quá! Con tìm thấy hóa thạch cổ đại lấp lánh rồi nè!',
  },
  {
    id: 'dino_trex',
    text: 'Đây là Khủng Long Bạo Chúa đi bước thật to nè!',
  },
  {
    id: 'dino_brachio',
    text: 'Bạn Khủng Long Cổ Dài thích ăn lá cây trên cao lắm đó!',
  },
  {
    id: 'dino_tricera',
    text: 'Bạn Khủng Long Ba Sừng húc đá thật là khỏe!',
  },
  {
    id: 'dino_ankylo',
    text: 'Bạn Khủng Long Đuôi Chùy đập đá tìm hóa thạch giỏi quá!',
  },
  {
    id: 'dino_spino',
    text: 'Bạn Khủng Long Vây Lưng bơi lội bắt cá siêu cừ luôn!',
  },
  {
    id: 'dino_ptero',
    text: 'Bạn Thằn Lằn Bay lượn vòng vòng trên bầu trời kìa!',
  },
  {
    id: 'dino_geyser',
    text: 'Phụt! Suối nước nóng phun hơi ấm lên cao quá kìa!',
  },
  {
    id: 'dino_coral',
    text: 'Ôi, rạn san hô đẹp quá! Đàn cá nhỏ đang bơi tung tăng kìa con!',
  },
  {
    id: 'dino_pearl',
    text: 'Lấp lánh quá! Con mở được vỏ sò có viên ngọc trai sáng ngời rồi nè!',
  },
  {
    id: 'dino_turtle',
    text: 'Bạn rùa biển đang bơi chậm rãi ngoài khơi kìa!',
  },
  {
    id: 'dino_rainbow',
    text: 'Oa! Sau cơn mưa có cầu vồng bảy sắc vắt qua thác nước đẹp quá nè!',
  },
  {
    id: 'dino_snow',
    text: 'Lạnh mát quá! Trên đỉnh núi đá có bông tuyết trắng rơi kìa con!',
  },
  // 3-Island Expansion + New Creatures + 6 Volcano Eruption Styles
  {
    id: 'dino_stego',
    text: 'Bạn Khủng Long Kiếm Lưng có hàng vảy đẹp quá nè!',
  },
  {
    id: 'dino_parasaur',
    text: 'Bạn Khủng Long Mào Nhạc kêu píp píp vui ghê chưa!',
  },
  {
    id: 'dino_plesio',
    text: 'Bạn Khủng Long Biển Xanh bơi lội uyển chuyển quá kìa!',
  },
  {
    id: 'dino_crystal',
    text: 'Leng keng! Cụm pha lê phát sáng ngân nga nghe thật hay!',
  },
  {
    id: 'dino_manta',
    text: 'Bạn cá đuối manta lượn sóng ngoài biển sâu thật là êm!',
  },
  {
    id: 'dino_blossom',
    text: 'Ôi, mưa cánh hoa hồng bay khắp Đảo Pha Lê đẹp quá con ơi!',
  },
  {
    id: 'dino_volcano_lava',
    text: 'Ù ù bùm! Núi lửa phun dung nham ấm rồi nè!',
  },
  {
    id: 'dino_volcano_bubbles',
    text: 'Bụp bụp bụp! Ôi, núi lửa phun toàn bong bóng xà phòng dễ thương quá!',
  },
  {
    id: 'dino_volcano_fireworks',
    text: 'Đoàng! Pháo hoa giấy rực rỡ nổ trên núi lửa vui quá trời!',
  },
  {
    id: 'dino_volcano_fruit',
    text: 'Rào rào! Mưa trái cây ngọt rơi từ núi lửa cho các bạn khủng long ăn nè!',
  },
  {
    id: 'dino_volcano_music',
    text: 'Tùng tùng tùng! Núi lửa đang hát vang nốt nhạc vui nhộn kìa!',
  },
  {
    id: 'dino_volcano_sneeze',
    text: 'Hắt xì! Núi lửa hắt hơi ra toàn bông tuyết lấp lánh rồi nè!',
  },
  {
    id: 'pok_family_box',
    text: 'Hộp thư yêu thương! Mình mở thẻ vui chơi cùng Ba Má nha con!',
  },
  {
    id: 'pok_balance_equal',
    text: 'Oa, hai bên cân bằng nhau rồi nè!',
  },
  // Wooden Tangram living puzzle celebrations
  { id: 'tangram_fish', text: 'Hoan hô! Con ghép xong Cá Vàng Bơi rồi nè!' },
  { id: 'tangram_boat', text: 'Hoan hô! Con ghép xong Thuyền Buồm rồi nè!' },
  { id: 'tangram_rocket', text: 'Hoan hô! Con ghép xong Tên Lửa Vũ Trụ rồi nè!' },
  { id: 'tangram_house', text: 'Hoan hô! Con ghép xong Ngôi Nhà Ấm rồi nè!' },
  { id: 'tangram_butterfly', text: 'Hoan hô! Con ghép xong Bướm Mùa Xuân rồi nè!' },
  { id: 'tangram_dino', text: 'Hoan hô! Con ghép xong Khủng Long Con rồi nè!' },
  { id: 'tangram_cat', text: 'Hoan hô! Con ghép xong Mèo Con Và Len rồi nè!' },
  { id: 'tangram_duck', text: 'Hoan hô! Con ghép xong Vịt Vàng Bơi Hồ rồi nè!' },
  // Wooden Tangram shape names
  { id: 'shape_triangle', text: 'Hình tam giác' },
  { id: 'shape_square', text: 'Hình vuông' },
  { id: 'shape_rect', text: 'Hình chữ nhật' },
  { id: 'shape_rhombus', text: 'Hình thoi' },
  { id: 'shape_trapezoid', text: 'Hình thang' },
  { id: 'shape_hexagon', text: 'Hình lục giác' },
  { id: 'shape_semicircle', text: 'Nửa hình tròn' },
  { id: 'shape_circle', text: 'Hình tròn' },
  { id: 'shape_star', text: 'Ngôi sao gỗ' },

  // Kept core feedback clips (cached)
  { id: 'home_welcome', text: 'Chào con nha! Mình chơi chút xíu hông?' },
  { id: 'praise_1', text: 'Hoan hô! Con giỏi quá trời!' },
  { id: 'praise_2', text: 'Hay quá con yêu ơi!' },
  { id: 'praise_3', text: 'Xuất sắc luôn nè!' },
  { id: 'praise_4', text: 'Đúng rồi! Thông minh quá!' },
  { id: 'praise_5', text: 'Chính xác! Tặng con ngôi sao nha!' },
  { id: 'praise_6', text: 'Giỏi quá! Ba Má tự hào lắm!' },
  { id: 'level_up', text: 'Hoan hô! Con lên cấp mới rồi nè!' },
  { id: 'try_1', text: 'Gần đúng rồi, thử lại nha con!' },
  { id: 'try_2', text: 'Không sao đâu, xem lại chút nha!' },
  { id: 'try_3', text: 'Chưa đúng rồi, chọn lại nha!' },
  { id: 'rest_lullaby', text: 'Tới giờ cho mắt nghỉ rồi, ra ôm Ba Má nha con!' },
];

export const VOICE_CATALOG: VoiceClipSpec[] = [
  ...VIETNAMESE_LETTERS.map((entry, idx) => ({
    id: `letter_${idx}`,
    text: `${entry.spokenName}. ${entry.word}.`,
  })),
  ...WORD_PUZZLES.map((p, idx) => ({
    id: `word_${idx}`,
    text: `${p.spokenWord}.`,
  })),
  ...VIETNAMESE_NUMBERS.map((label, idx) => ({
    id: `num_${idx}`,
    text: label,
  })),
  ...BONDING_CARDS.map((card, idx) => ({
    id: `bonding_${idx}`,
    text: card.prompt
      .replace(/\{name\}/g, 'Con')
      .replace(/\{dad\}/g, 'Ba')
      .replace(/\{mom\}/g, 'Má'),
  })),
  ...CORE_PROMPTS,
];
