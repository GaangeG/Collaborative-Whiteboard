import { BoardElement } from '@/store/useBoardStore';
import { Locale } from '@/i18n/types';

export type TemplateId = 'kanban' | 'swot' | 'flowchart' | 'mindmap' | 'retrospective';

function makeBox(
  idGen: () => string,
  opts: {
    type?: string;
    x: number;
    y: number;
    width: number;
    height: number;
    strokeColor: string;
    fillColor: string;
    strokeWidth?: number;
    label?: string;
    labelColor?: string;
    labelFontSize?: number;
  }
): BoardElement {
  return {
    id: idGen(),
    type: opts.type || 'rounded_rectangle',
    x: opts.x,
    y: opts.y,
    width: opts.width,
    height: opts.height,
    strokeColor: opts.strokeColor,
    strokeWidth: opts.strokeWidth ?? 2,
    fillColor: opts.fillColor,
    label: opts.label || '',
    labelColor: opts.labelColor || '#18181b',
    labelFontSize: opts.labelFontSize ?? 15,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
  };
}

function makeSticky(
  idGen: () => string,
  opts: {
    x: number;
    y: number;
    width?: number;
    height?: number;
    fillColor: string;
    strokeColor: string;
    text: string;
  }
): BoardElement {
  return {
    id: idGen(),
    type: 'sticky',
    x: opts.x,
    y: opts.y,
    width: opts.width ?? 180,
    height: opts.height ?? 100,
    fillColor: opts.fillColor,
    strokeColor: opts.strokeColor,
    strokeWidth: 1,
    text: opts.text,
    fontFamily: 'Arial',
    fontStyle: 'normal',
    textDecoration: '',
    textAlign: 'center',
    fontSize: 14,
    textColor: '#1f2937',
    lineHeight: 1.4,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
  };
}

function makeTitle(
  idGen: () => string,
  opts: { x: number; y: number; text: string; width?: number; fontSize?: number; color?: string }
): BoardElement {
  return {
    id: idGen(),
    type: 'text',
    x: opts.x,
    y: opts.y,
    width: opts.width ?? 360,
    text: opts.text,
    fontSize: opts.fontSize ?? 24,
    fontFamily: 'Arial',
    fontStyle: 'bold',
    textDecoration: '',
    textAlign: 'left',
    textColor: opts.color || '#18181b',
    strokeColor: opts.color || '#18181b',
    strokeWidth: 2,
    lineHeight: 1.3,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
  };
}

function makeArrow(
  idGen: () => string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color = '#52525b'
): BoardElement {
  return {
    id: idGen(),
    type: 'arrow',
    x: 0,
    y: 0,
    points: [x1, y1, x2, y2],
    strokeColor: color,
    strokeWidth: 2,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
  };
}

export function buildTemplateElements(
  templateId: TemplateId,
  centerX: number,
  centerY: number,
  locale: Locale,
  idGen: () => string
): BoardElement[] {
  const isTr = locale === 'tr';

  if (templateId === 'kanban') {
    const totalW = 760;
    const totalH = 440;
    const ox = Math.round(centerX - totalW / 2);
    const oy = Math.round(centerY - totalH / 2);
    const colW = 240;
    const gap = 20;

    const cols = [
      {
        title: isTr ? 'Yapılacaklar' : 'To Do',
        headerBg: '#e0f2fe',
        headerStroke: '#0284c7',
        bodyBg: '#f8fafc',
        cards: isTr
          ? ['Kullanıcı akışını tasarla', 'API uçlarını belirle']
          : ['Design user flow', 'Define API endpoints'],
        cardBg: '#fef08a',
        cardStroke: '#ca8a04',
      },
      {
        title: isTr ? 'Devam Edenler' : 'In Progress',
        headerBg: '#fef3c7',
        headerStroke: '#d97706',
        bodyBg: '#f8fafc',
        cards: isTr ? ['Tuval bileşenini geliştir'] : ['Build canvas component'],
        cardBg: '#fed7aa',
        cardStroke: '#ea580c',
      },
      {
        title: isTr ? 'Tamamlananlar' : 'Done',
        headerBg: '#dcfce7',
        headerStroke: '#16a34a',
        bodyBg: '#f8fafc',
        cards: isTr ? ['Proje kurulumu tamamlandı'] : ['Project setup complete'],
        cardBg: '#bbf7d0',
        cardStroke: '#15803d',
      },
    ];

    const out: BoardElement[] = [
      makeTitle(idGen, {
        x: ox,
        y: oy,
        text: isTr ? 'Kanban Panosu' : 'Kanban Board',
      }),
    ];

    cols.forEach((col, idx) => {
      const cx = ox + idx * (colW + gap);
      const bodyY = oy + 46;
      out.push(
        makeBox(idGen, {
          x: cx,
          y: bodyY,
          width: colW,
          height: 380,
          strokeColor: '#cbd5e1',
          fillColor: col.bodyBg,
          strokeWidth: 2,
        }),
        makeBox(idGen, {
          x: cx,
          y: bodyY,
          width: colW,
          height: 46,
          strokeColor: col.headerStroke,
          fillColor: col.headerBg,
          label: col.title,
          labelColor: '#0f172a',
          labelFontSize: 15,
        })
      );

      col.cards.forEach((cardText, cIdx) => {
        out.push(
          makeSticky(idGen, {
            x: cx + 20,
            y: bodyY + 66 + cIdx * 116,
            width: colW - 40,
            height: 96,
            fillColor: col.cardBg,
            strokeColor: col.cardStroke,
            text: cardText,
          })
        );
      });
    });

    return out;
  }

  if (templateId === 'swot') {
    const totalW = 680;
    const totalH = 520;
    const ox = Math.round(centerX - totalW / 2);
    const oy = Math.round(centerY - totalH / 2);
    const cellW = 330;
    const cellH = 220;
    const gap = 20;

    const quadrants = [
      {
        dx: 0,
        dy: 0,
        title: isTr ? 'Güçlü Yönler (S)' : 'Strengths (S)',
        bg: '#ecfdf5',
        headerBg: '#a7f3d0',
        stroke: '#059669',
        note: isTr ? 'Hızlı gerçek zamanlı ekip senkronizasyonu' : 'Fast real-time team sync',
        noteBg: '#bbf7d0',
      },
      {
        dx: cellW + gap,
        dy: 0,
        title: isTr ? 'Zayıf Yönler (W)' : 'Weaknesses (W)',
        bg: '#fff1f2',
        headerBg: '#fecdd3',
        stroke: '#e11d48',
        note: isTr ? 'İyileştirilmesi gereken alanlar' : 'Areas needing improvement',
        noteBg: '#fecaca',
      },
      {
        dx: 0,
        dy: cellH + gap,
        title: isTr ? 'Fırsatlar (O)' : 'Opportunities (O)',
        bg: '#f0f9ff',
        headerBg: '#bae6fd',
        stroke: '#0284c7',
        note: isTr ? 'Yeni entegrasyonlar ve kullanıcı kitlesi' : 'New integrations & audience',
        noteBg: '#bae6fd',
      },
      {
        dx: cellW + gap,
        dy: cellH + gap,
        title: isTr ? 'Tehditler (T)' : 'Threats (T)',
        bg: '#fffbeb',
        headerBg: '#fde68a',
        stroke: '#d97706',
        note: isTr ? 'Rekabet ve dış risk faktörleri' : 'Competition & external risks',
        noteBg: '#fef08a',
      },
    ];

    const out: BoardElement[] = [
      makeTitle(idGen, {
        x: ox,
        y: oy,
        text: isTr ? 'SWOT Analizi' : 'SWOT Analysis',
      }),
    ];

    quadrants.forEach((q) => {
      const qx = ox + q.dx;
      const qy = oy + 46 + q.dy;
      out.push(
        makeBox(idGen, {
          x: qx,
          y: qy,
          width: cellW,
          height: cellH,
          strokeColor: q.stroke,
          fillColor: q.bg,
        }),
        makeBox(idGen, {
          x: qx,
          y: qy,
          width: cellW,
          height: 42,
          strokeColor: q.stroke,
          fillColor: q.headerBg,
          label: q.title,
          labelColor: '#0f172a',
          labelFontSize: 15,
        }),
        makeSticky(idGen, {
          x: qx + 28,
          y: qy + 66,
          width: cellW - 56,
          height: 112,
          fillColor: q.noteBg,
          strokeColor: q.stroke,
          text: q.note,
        })
      );
    });

    return out;
  }

  if (templateId === 'flowchart') {
    const ox = Math.round(centerX - 310);
    const oy = Math.round(centerY - 230);

    const startX = ox + 220;
    const startY = oy + 48;
    const procY = startY + 96;
    const decY = procY + 104;
    const endLeftX = ox + 40;
    const endRightX = ox + 420;
    const endY = decY + 150;

    return [
      makeTitle(idGen, {
        x: ox + 40,
        y: oy,
        text: isTr ? 'Akış Şeması' : 'Flowchart',
      }),
      makeBox(idGen, {
        type: 'rounded_rectangle',
        x: startX,
        y: startY,
        width: 180,
        height: 54,
        strokeColor: '#0d9488',
        fillColor: '#ccfbf1',
        label: isTr ? 'Başla' : 'Start',
        labelFontSize: 15,
      }),
      makeArrow(idGen, startX + 90, startY + 54, startX + 90, procY - 4),
      makeBox(idGen, {
        type: 'rectangle',
        x: startX,
        y: procY,
        width: 180,
        height: 60,
        strokeColor: '#2563eb',
        fillColor: '#dbeafe',
        label: isTr ? 'İşlem Adımı' : 'Process Step',
        labelFontSize: 15,
      }),
      makeArrow(idGen, startX + 90, procY + 60, startX + 90, decY - 4),
      makeBox(idGen, {
        type: 'rhombus',
        x: startX + 10,
        y: decY,
        width: 160,
        height: 110,
        strokeColor: '#d97706',
        fillColor: '#fef3c7',
        label: isTr ? 'Onaylandı mı?' : 'Approved?',
        labelFontSize: 14,
      }),
      makeArrow(idGen, startX + 10, decY + 55, endLeftX + 85, endY - 6, '#16a34a'),
      makeArrow(idGen, startX + 170, decY + 55, endRightX + 85, endY - 6, '#dc2626'),
      makeBox(idGen, {
        type: 'rounded_rectangle',
        x: endLeftX,
        y: endY,
        width: 170,
        height: 58,
        strokeColor: '#16a34a',
        fillColor: '#dcfce7',
        label: isTr ? 'Evet: Yayınla' : 'Yes: Publish',
        labelFontSize: 14,
      }),
      makeBox(idGen, {
        type: 'rounded_rectangle',
        x: endRightX,
        y: endY,
        width: 170,
        height: 58,
        strokeColor: '#e11d48',
        fillColor: '#ffe4e6',
        label: isTr ? 'Hayır: Düzenle' : 'No: Revise',
        labelFontSize: 14,
      }),
    ];
  }

  if (templateId === 'mindmap') {
    const cx = Math.round(centerX);
    const cy = Math.round(centerY);

    const branches = [
      {
        x: cx - 320,
        y: cy - 165,
        label: isTr ? 'Hedefler' : 'Goals',
        stroke: '#0284c7',
        fill: '#e0f2fe',
        subX: cx - 360,
        subY: cy - 255,
        subLabel: isTr ? 'Öncelik 1' : 'Priority 1',
      },
      {
        x: cx + 160,
        y: cy - 165,
        label: isTr ? 'Strateji' : 'Strategy',
        stroke: '#7c3aed',
        fill: '#ede9fe',
        subX: cx + 200,
        subY: cy - 255,
        subLabel: isTr ? 'Yol Haritası' : 'Roadmap',
      },
      {
        x: cx - 320,
        y: cy + 105,
        label: isTr ? 'Kaynaklar' : 'Resources',
        stroke: '#059669',
        fill: '#d1fae5',
        subX: cx - 360,
        subY: cy + 195,
        subLabel: isTr ? 'Ekip & Araçlar' : 'Team & Tools',
      },
      {
        x: cx + 160,
        y: cy + 105,
        label: isTr ? 'Riskler' : 'Risks',
        stroke: '#d97706',
        fill: '#fef3c7',
        subX: cx + 200,
        subY: cy + 195,
        subLabel: isTr ? 'Önlemler' : 'Mitigations',
      },
    ];

    const out: BoardElement[] = [];

    branches.forEach((b) => {
      out.push(
        makeArrow(idGen, cx, cy, b.x + 80, b.y + 30, b.stroke),
        makeArrow(idGen, b.x + 80, b.y + 30, b.subX + 75, b.subY + 24, b.stroke),
        makeBox(idGen, {
          x: b.x,
          y: b.y,
          width: 160,
          height: 60,
          strokeColor: b.stroke,
          fillColor: b.fill,
          label: b.label,
          labelFontSize: 15,
        }),
        makeBox(idGen, {
          x: b.subX,
          y: b.subY,
          width: 150,
          height: 46,
          strokeColor: b.stroke,
          fillColor: '#ffffff',
          label: b.subLabel,
          labelFontSize: 13,
        })
      );
    });

    out.push(
      makeBox(idGen, {
        x: cx - 95,
        y: cy - 38,
        width: 190,
        height: 76,
        strokeColor: '#18181b',
        fillColor: '#18181b',
        label: isTr ? 'Ana Fikir' : 'Central Idea',
        labelColor: '#ffffff',
        labelFontSize: 17,
      })
    );

    return out;
  }

  // retrospective
  const totalW = 760;
  const totalH = 440;
  const ox = Math.round(centerX - totalW / 2);
  const oy = Math.round(centerY - totalH / 2);
  const colW = 240;
  const gap = 20;

  const retroCols = [
    {
      title: isTr ? 'İyi Gidenler' : 'Went Well',
      headerBg: '#dcfce7',
      headerStroke: '#16a34a',
      cardBg: '#bbf7d0',
      cardStroke: '#15803d',
      note: isTr ? 'Ekip içi iletişim çok akıcıydı' : 'Team communication flowed well',
    },
    {
      title: isTr ? 'Geliştirilecekler' : 'To Improve',
      headerBg: '#fef3c7',
      headerStroke: '#d97706',
      cardBg: '#fef08a',
      cardStroke: '#ca8a04',
      note: isTr ? 'Test otomasyonu artırılmalı' : 'Increase test automation coverage',
    },
    {
      title: isTr ? 'Aksiyon Maddeleri' : 'Action Items',
      headerBg: '#e0e7ff',
      headerStroke: '#4f46e5',
      cardBg: '#ddd6fe',
      cardStroke: '#6d28d9',
      note: isTr ? 'Haftalık tasarım gözden geçirmesi planla' : 'Schedule weekly design review',
    },
  ];

  const out: BoardElement[] = [
    makeTitle(idGen, {
      x: ox,
      y: oy,
      text: isTr ? 'Sprint Retrospektif' : 'Sprint Retrospective',
    }),
  ];

  retroCols.forEach((col, idx) => {
    const cx = ox + idx * (colW + gap);
    const bodyY = oy + 46;
    out.push(
      makeBox(idGen, {
        x: cx,
        y: bodyY,
        width: colW,
        height: 360,
        strokeColor: '#cbd5e1',
        fillColor: '#f8fafc',
      }),
      makeBox(idGen, {
        x: cx,
        y: bodyY,
        width: colW,
        height: 46,
        strokeColor: col.headerStroke,
        fillColor: col.headerBg,
        label: col.title,
        labelColor: '#0f172a',
        labelFontSize: 15,
      }),
      makeSticky(idGen, {
        x: cx + 20,
        y: bodyY + 68,
        width: colW - 40,
        height: 112,
        fillColor: col.cardBg,
        strokeColor: col.cardStroke,
        text: col.note,
      })
    );
  });

  return out;
}
