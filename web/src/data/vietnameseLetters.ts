import { ArtKey } from '../graphics/letterArt';

export interface LetterEntry {
  letter: string;
  spokenName: string;
  word: string;
  sentence: string;
  artKey: ArtKey;
  color: string;
  strokes: Array<Array<[number, number]>>;
}

export interface WordPuzzle {
  word: string;
  letters: string[];
  spokenWord: string;
  artKey: ArtKey;
  minAge: '3-4' | '5-6';
}

export const VIETNAMESE_LETTERS: LetterEntry[] = [
  {
    letter: 'A',
    spokenName: 'Chữ A',
    word: 'Anh trai',
    sentence: 'Anh trai chơi xếp hình cùng bé.',
    artKey: 'boy',
    color: '#FF7B72',
    strokes: [
      [[0.5, 0.18], [0.24, 0.84]],
      [[0.5, 0.18], [0.76, 0.84]],
      [[0.33, 0.6], [0.67, 0.6]],
    ],
  },
  {
    letter: 'Ă',
    spokenName: 'Chữ Á',
    word: 'Ăn cơm',
    sentence: 'Bé ăn cơm ngoan cùng cả nhà.',
    artKey: 'rice',
    color: '#FFB703',
    strokes: [
      [[0.5, 0.28], [0.25, 0.84]],
      [[0.5, 0.28], [0.75, 0.84]],
      [[0.34, 0.62], [0.66, 0.62]],
      [[0.36, 0.15], [0.5, 0.22], [0.64, 0.15]],
    ],
  },
  {
    letter: 'Â',
    spokenName: 'Chữ Ớ',
    word: 'Ấm trà',
    sentence: 'Ấm trà thơm mời ông bà uống nước.',
    artKey: 'teapot',
    color: '#4ECDC4',
    strokes: [
      [[0.5, 0.28], [0.25, 0.84]],
      [[0.5, 0.28], [0.75, 0.84]],
      [[0.34, 0.62], [0.66, 0.62]],
      [[0.36, 0.22], [0.5, 0.14], [0.64, 0.22]],
    ],
  },
  {
    letter: 'B',
    spokenName: 'Chữ Bờ',
    word: 'Bố',
    sentence: 'Bố bế bé bay cao lên trời.',
    artKey: 'dad',
    color: '#5AA9E6',
    strokes: [
      [[0.3, 0.18], [0.3, 0.84]],
      [[0.3, 0.18], [0.65, 0.22], [0.68, 0.44], [0.3, 0.49]],
      [[0.3, 0.49], [0.7, 0.54], [0.7, 0.8], [0.3, 0.84]],
    ],
  },
  {
    letter: 'C',
    spokenName: 'Chữ Cờ',
    word: 'Cần cẩu',
    sentence: 'Cần cẩu vàng nâng khối gỗ to.',
    artKey: 'crane',
    color: '#FFB703',
    strokes: [
      [[0.72, 0.24], [0.46, 0.18], [0.26, 0.34], [0.26, 0.68], [0.46, 0.84], [0.72, 0.78]],
    ],
  },
  {
    letter: 'D',
    spokenName: 'Chữ Dờ',
    word: 'Dê con',
    sentence: 'Dê con gặm cỏ xanh trên đồi.',
    artKey: 'goat',
    color: '#8CD790',
    strokes: [
      [[0.3, 0.18], [0.3, 0.84]],
      [[0.3, 0.18], [0.68, 0.24], [0.74, 0.51], [0.68, 0.78], [0.3, 0.84]],
    ],
  },
  {
    letter: 'Đ',
    spokenName: 'Chữ Đờ',
    word: 'Đèn ông sao',
    sentence: 'Đèn ông sao lấp lánh đêm rằm.',
    artKey: 'star_lantern',
    color: '#F26B5B',
    strokes: [
      [[0.3, 0.18], [0.3, 0.84]],
      [[0.3, 0.18], [0.68, 0.24], [0.74, 0.51], [0.68, 0.78], [0.3, 0.84]],
      [[0.18, 0.5], [0.44, 0.5]],
    ],
  },
  {
    letter: 'E',
    spokenName: 'Chữ E',
    word: 'Em bé',
    sentence: 'Em bé cười khanh khách thật vui.',
    artKey: 'baby',
    color: '#FF9F1C',
    strokes: [
      [[0.3, 0.18], [0.3, 0.84]],
      [[0.3, 0.18], [0.72, 0.18]],
      [[0.3, 0.5], [0.64, 0.5]],
      [[0.3, 0.84], [0.72, 0.84]],
    ],
  },
  {
    letter: 'Ê',
    spokenName: 'Chữ Ê',
    word: 'Ếch xanh',
    sentence: 'Ếch xanh nhảy tùm xuống ao sen.',
    artKey: 'frog',
    color: '#6BCB77',
    strokes: [
      [[0.32, 0.28], [0.32, 0.84]],
      [[0.32, 0.28], [0.7, 0.28]],
      [[0.32, 0.56], [0.64, 0.56]],
      [[0.32, 0.84], [0.7, 0.84]],
      [[0.38, 0.22], [0.5, 0.14], [0.62, 0.22]],
    ],
  },
  {
    letter: 'G',
    spokenName: 'Chữ Gờ',
    word: 'Gấu bông',
    sentence: 'Gấu bông mềm mại ôm thật thích.',
    artKey: 'teddy',
    color: '#C98A5B',
    strokes: [
      [[0.72, 0.26], [0.48, 0.18], [0.26, 0.36], [0.26, 0.68], [0.48, 0.84], [0.72, 0.74], [0.72, 0.54], [0.52, 0.54]],
    ],
  },
  {
    letter: 'H',
    spokenName: 'Chữ Hờ',
    word: 'Hoa hồng',
    sentence: 'Hoa hồng thơm ngát trong vườn nhà.',
    artKey: 'flower',
    color: '#FF758F',
    strokes: [
      [[0.28, 0.18], [0.28, 0.84]],
      [[0.72, 0.18], [0.72, 0.84]],
      [[0.28, 0.5], [0.72, 0.5]],
    ],
  },
  {
    letter: 'I',
    spokenName: 'Chữ I',
    word: 'In dấu chân',
    sentence: 'In dấu chân nhỏ trên bãi cát.',
    artKey: 'footprint',
    color: '#5AA9E6',
    strokes: [
      [[0.5, 0.22], [0.5, 0.84]],
      [[0.36, 0.22], [0.64, 0.22]],
      [[0.36, 0.84], [0.64, 0.84]],
    ],
  },
  {
    letter: 'K',
    spokenName: 'Chữ Ca',
    word: 'Khủng long',
    sentence: 'Khủng long Bibo là bạn thân của bé.',
    artKey: 'dino',
    color: '#6BCB77',
    strokes: [
      [[0.3, 0.18], [0.3, 0.84]],
      [[0.7, 0.18], [0.3, 0.52]],
      [[0.34, 0.48], [0.72, 0.84]],
    ],
  },
  {
    letter: 'L',
    spokenName: 'Chữ Lờ',
    word: 'Lửa trại',
    sentence: 'Lửa trại ấm áp khi cả nhà đi cắm trại.',
    artKey: 'campfire',
    color: '#FF6B6B',
    strokes: [
      [[0.32, 0.18], [0.32, 0.84], [0.72, 0.84]],
    ],
  },
  {
    letter: 'M',
    spokenName: 'Chữ Mờ',
    word: 'Mẹ',
    sentence: 'Mẹ ôm bé vào lòng và kể chuyện hay.',
    artKey: 'mom',
    color: '#F28482',
    strokes: [
      [[0.22, 0.84], [0.22, 0.2]],
      [[0.22, 0.2], [0.5, 0.58], [0.78, 0.2]],
      [[0.78, 0.2], [0.78, 0.84]],
    ],
  },
  {
    letter: 'N',
    spokenName: 'Chữ Nờ',
    word: 'Ngôi nhà',
    sentence: 'Ngôi nhà nhỏ tràn ngập tiếng cười.',
    artKey: 'house',
    color: '#4ECDC4',
    strokes: [
      [[0.26, 0.84], [0.26, 0.18]],
      [[0.26, 0.18], [0.74, 0.84]],
      [[0.74, 0.84], [0.74, 0.18]],
    ],
  },
  {
    letter: 'O',
    spokenName: 'Chữ O',
    word: 'Ong vàng',
    sentence: 'Ong vàng chăm chỉ đi tìm mật hoa.',
    artKey: 'bee',
    color: '#FFD166',
    strokes: [
      [[0.5, 0.18], [0.26, 0.34], [0.26, 0.68], [0.5, 0.84], [0.74, 0.68], [0.74, 0.34], [0.5, 0.18]],
    ],
  },
  {
    letter: 'Ô',
    spokenName: 'Chữ Ô',
    word: 'Ô tô',
    sentence: 'Ô tô chạy bon bon trên đường phố.',
    artKey: 'car',
    color: '#FB8500',
    strokes: [
      [[0.5, 0.28], [0.28, 0.42], [0.28, 0.72], [0.5, 0.84], [0.72, 0.72], [0.72, 0.42], [0.5, 0.28]],
      [[0.36, 0.22], [0.5, 0.14], [0.64, 0.22]],
    ],
  },
  {
    letter: 'Ơ',
    spokenName: 'Chữ Ơ',
    word: 'Quả bơ',
    sentence: 'Quả bơ xanh béo ngậy thật bổ dưỡng.',
    artKey: 'avocado',
    color: '#8CD790',
    strokes: [
      [[0.48, 0.22], [0.24, 0.38], [0.24, 0.7], [0.48, 0.84], [0.72, 0.7], [0.72, 0.38], [0.48, 0.22]],
      [[0.7, 0.28], [0.8, 0.22], [0.76, 0.38]],
    ],
  },
  {
    letter: 'P',
    spokenName: 'Chữ Pờ',
    word: 'Pháo hoa',
    sentence: 'Pháo hoa rực rỡ trên bầu trời đêm.',
    artKey: 'firework',
    color: '#9B7EDE',
    strokes: [
      [[0.32, 0.18], [0.32, 0.84]],
      [[0.32, 0.18], [0.68, 0.22], [0.7, 0.48], [0.32, 0.52]],
    ],
  },
  {
    letter: 'Q',
    spokenName: 'Chữ Cu',
    word: 'Quả bóng',
    sentence: 'Quả bóng tròn lăn đi thật nhanh.',
    artKey: 'ball',
    color: '#FF6B6B',
    strokes: [
      [[0.5, 0.18], [0.26, 0.34], [0.26, 0.66], [0.5, 0.82], [0.74, 0.66], [0.74, 0.34], [0.5, 0.18]],
      [[0.55, 0.68], [0.78, 0.86]],
    ],
  },
  {
    letter: 'R',
    spokenName: 'Chữ Rờ',
    word: 'Rùa con',
    sentence: 'Rùa con cõng chiếc mai xanh đi dạo.',
    artKey: 'turtle',
    color: '#4E9F5D',
    strokes: [
      [[0.3, 0.18], [0.3, 0.84]],
      [[0.3, 0.18], [0.68, 0.22], [0.68, 0.48], [0.3, 0.52]],
      [[0.46, 0.52], [0.74, 0.84]],
    ],
  },
  {
    letter: 'S',
    spokenName: 'Chữ Sờ',
    word: 'Sư tử',
    sentence: 'Sư tử dũng cảm là vua muôn loài.',
    artKey: 'lion',
    color: '#FB8500',
    strokes: [
      [[0.7, 0.24], [0.46, 0.18], [0.28, 0.32], [0.5, 0.5], [0.72, 0.66], [0.5, 0.84], [0.26, 0.76]],
    ],
  },
  {
    letter: 'T',
    spokenName: 'Chữ Tờ',
    word: 'Tàu hỏa',
    sentence: 'Tàu hỏa xình xịch tu tu qua cầu.',
    artKey: 'train',
    color: '#4ECDC4',
    strokes: [
      [[0.22, 0.2], [0.78, 0.2]],
      [[0.5, 0.2], [0.5, 0.84]],
    ],
  },
  {
    letter: 'U',
    spokenName: 'Chữ U',
    word: 'Ủng đi mưa',
    sentence: 'Bé đi ủng vàng nhảy qua vũng nước.',
    artKey: 'boots',
    color: '#FFD166',
    strokes: [
      [[0.28, 0.18], [0.28, 0.64], [0.5, 0.84], [0.72, 0.64], [0.72, 0.18]],
    ],
  },
  {
    letter: 'Ư',
    spokenName: 'Chữ Ư',
    word: 'Ước mơ',
    sentence: 'Bé ước mơ bay tên lửa lên mặt trăng.',
    artKey: 'rocket',
    color: '#5AA9E6',
    strokes: [
      [[0.28, 0.2], [0.28, 0.66], [0.48, 0.84], [0.7, 0.66], [0.7, 0.2]],
      [[0.7, 0.26], [0.8, 0.2], [0.76, 0.36]],
    ],
  },
  {
    letter: 'V',
    spokenName: 'Chữ Vờ',
    word: 'Voi con',
    sentence: 'Voi con vòi dài phun nước mát quá.',
    artKey: 'elephant',
    color: '#8FBCE6',
    strokes: [
      [[0.24, 0.18], [0.5, 0.84], [0.76, 0.18]],
    ],
  },
  {
    letter: 'X',
    spokenName: 'Chữ Xờ',
    word: 'Xe cứu hỏa',
    sentence: 'Xe cứu hỏa màu đỏ chạy thật nhanh.',
    artKey: 'firetruck',
    color: '#F25444',
    strokes: [
      [[0.26, 0.18], [0.74, 0.84]],
      [[0.74, 0.18], [0.26, 0.84]],
    ],
  },
  {
    letter: 'Y',
    spokenName: 'Chữ I dài',
    word: 'Yêu thương',
    sentence: 'Cả nhà mình luôn yêu thương nhau.',
    artKey: 'heart',
    color: '#F26B5B',
    strokes: [
      [[0.26, 0.18], [0.5, 0.52]],
      [[0.74, 0.18], [0.5, 0.52]],
      [[0.5, 0.52], [0.5, 0.84]],
    ],
  },
];

export const WORD_PUZZLES: WordPuzzle[] = [
  { word: 'BỐ', letters: ['B', 'Ố'], spokenWord: 'Bố', artKey: 'dad', minAge: '3-4' },
  { word: 'MẸ', letters: ['M', 'Ẹ'], spokenWord: 'Mẹ', artKey: 'mom', minAge: '3-4' },
  { word: 'ÔNG', letters: ['Ô', 'N', 'G'], spokenWord: 'Ông', artKey: 'grandpa', minAge: '3-4' },
  { word: 'BÀ', letters: ['B', 'À'], spokenWord: 'Bà', artKey: 'grandma', minAge: '3-4' },
  { word: 'XE', letters: ['X', 'E'], spokenWord: 'Xe', artKey: 'car', minAge: '3-4' },
  { word: 'CÁ', letters: ['C', 'Á'], spokenWord: 'Cá', artKey: 'fish', minAge: '3-4' },
  { word: 'GÀ', letters: ['G', 'À'], spokenWord: 'Gà', artKey: 'chicken', minAge: '3-4' },
  { word: 'BÒ', letters: ['B', 'Ò'], spokenWord: 'Bò', artKey: 'goat', minAge: '3-4' },
  { word: 'MÈO', letters: ['M', 'È', 'O'], spokenWord: 'Mèo', artKey: 'cat', minAge: '5-6' },
  { word: 'CHÓ', letters: ['C', 'H', 'Ó'], spokenWord: 'Chó', artKey: 'puppy', minAge: '5-6' },
  { word: 'TÀU', letters: ['T', 'À', 'U'], spokenWord: 'Tàu', artKey: 'train', minAge: '5-6' },
  { word: 'NHÀ', letters: ['N', 'H', 'À'], spokenWord: 'Nhà', artKey: 'house', minAge: '5-6' },
  { word: 'MÂY', letters: ['M', 'Â', 'Y'], spokenWord: 'Mây', artKey: 'cloud', minAge: '5-6' },
  { word: 'SAO', letters: ['S', 'A', 'O'], spokenWord: 'Sao', artKey: 'star', minAge: '5-6' },
  { word: 'CÂY', letters: ['C', 'Â', 'Y'], spokenWord: 'Cây', artKey: 'tree', minAge: '5-6' },
  { word: 'HOA', letters: ['H', 'O', 'A'], spokenWord: 'Hoa', artKey: 'flower', minAge: '5-6' },
];
