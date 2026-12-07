export type MenuWindowId = 'bio' | 'works' | 'statement' | 'contact';

export interface SpatialWindowConfig {
  id: MenuWindowId;
  index: string;
  label: string;
  koreanLabel: string;
  subtitle: string;
  routePath: string;
  previewSummary: string;
  /** World-space position in the curved Minority Report amphitheater around LEE TAE YONG */
  position: [number, number, number];
  /** Base Euler rotation [x, y, z] angling inward toward the viewer */
  rotation: [number, number, number];
  /** Physical width and height of the floating glass window */
  size: [number, number];
  /** Camera position when inspecting/focusing this window */
  focusCameraPos: [number, number, number];
  /** Camera lookAt target when inspecting this window */
  focusTarget: [number, number, number];
  /** Accent sky hue tint for subtle variation across panes */
  tintHex: number;
  /** Floating oscillation phase offset */
  floatPhase: number;
}

export const OVERVIEW_CAMERA = {
  position: [0, 0.35, 11.4] as [number, number, number],
  target: [0, 0.05, 0] as [number, number, number],
};

export const SPATIAL_MENU_WINDOWS: SpatialWindowConfig[] = [
  {
    id: 'bio',
    index: '01',
    label: 'Bio',
    koreanLabel: '작가 소개',
    subtitle: 'Artist Profile & Exhibitions',
    routePath: '/bio',
    previewSummary:
      '작가 이태용의 연보, 주요 전시 이력, 레지던시 및 소장 기록이 연결될 공간입니다.',
    position: [-4.55, 1.55, 1.55],
    rotation: [0.06, 0.36, 0.015],
    size: [2.75, 1.72],
    focusCameraPos: [-2.75, 1.45, 5.15],
    focusTarget: [-4.55, 1.55, 1.55],
    tintHex: 0x8fd3ff,
    floatPhase: 0.4,
  },
  {
    id: 'works',
    index: '02',
    label: 'Works',
    koreanLabel: '작품 아카이브',
    subtitle: 'Selected Works & Archive',
    routePath: '/works',
    previewSummary:
      '회화, 설치, 미디어 작업 등 연도별 및 시리즈별 작품 아카이브 페이지로 연결됩니다.',
    position: [-3.45, -1.55, 2.75],
    rotation: [-0.07, 0.27, -0.012],
    size: [2.9, 1.8],
    focusCameraPos: [-2.05, -1.3, 6.25],
    focusTarget: [-3.45, -1.55, 2.75],
    tintHex: 0x76c7ff,
    floatPhase: 1.9,
  },
  {
    id: 'statement',
    index: '03',
    label: 'Statement',
    koreanLabel: '작가 노트',
    subtitle: 'Artistic Vision & Notes',
    routePath: '/statement',
    previewSummary:
      '작업의 개념적 배경, 공간과 빛에 대한 사유, 전시 서문을 담는 페이지로 연결됩니다.',
    position: [4.55, 1.48, 1.65],
    rotation: [0.05, -0.35, -0.014],
    size: [2.85, 1.74],
    focusCameraPos: [2.75, 1.4, 5.25],
    focusTarget: [4.55, 1.48, 1.65],
    tintHex: 0x99dcff,
    floatPhase: 3.3,
  },
  {
    id: 'contact',
    index: '04',
    label: 'Contact',
    koreanLabel: '문의 및 연락처',
    subtitle: 'Studio & Representation',
    routePath: '/contact',
    previewSummary:
      '전시 제안, 작품 문의, 스튜디오 연락처 및 아카이브 채널이 연결될 공간입니다.',
    position: [3.55, -1.5, 2.65],
    rotation: [-0.06, -0.28, 0.012],
    size: [2.75, 1.72],
    focusCameraPos: [2.15, -1.25, 6.15],
    focusTarget: [3.55, -1.5, 2.65],
    tintHex: 0x82ceff,
    floatPhase: 4.8,
  },
];
