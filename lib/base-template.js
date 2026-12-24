/**
 * dsh-plane-annot base template (固定基础模板).
 *
 * These 8 categories are fixed core data: every extension template and every
 * board instance always contains them. They cannot be removed or overridden
 * away by templates; templates may only extend them (append fields) and add
 * their own categories.
 */
export const BASE_EXTENSION_ID = 'generic'

export const BASE_TEMPLATE = {
  "id": "generic",
  "name": "通用平面标注",
  "description": "基础模板：区域、多边形区域、椭圆、路线划线、连线箭头、点位、文字笔记、时间轴区域。这 8 个类别固定在核心里，始终可用，可被扩展模板追加字段与类别。",
  "extends": null,
  "grid": {
    "cellWidth": 16,
    "cellHeight": 16,
    "originX": 0,
    "originY": 0,
    "label": "格"
  },
  "palette": [
    "#4dd0e1",
    "#7bd88f",
    "#ffd166",
    "#f78c6c",
    "#ff6b81",
    "#9d8cff",
    "#64b5f6",
    "#b0bec5"
  ],
  "categories": [
    {
      "id": "region",
      "name": "区域（矩形）",
      "color": "#7bd88f",
      "glyph": "▢",
      "defaultShape": "rect",
      "description": "框出一块矩形区域，并在说明里写清范围用途。",
      "fields": [
        {
          "key": "role",
          "label": "区域用途",
          "type": "text",
          "default": ""
        },
        {
          "key": "note",
          "label": "补充说明",
          "type": "textarea",
          "default": ""
        }
      ]
    },
    {
      "id": "area",
      "name": "多边形区域",
      "color": "#4dd0e1",
      "glyph": "⬠",
      "defaultShape": "polygon",
      "description": "用多边形圈出不规则区域（房间、地块、区域划分等）。",
      "fields": [
        {
          "key": "role",
          "label": "区域用途",
          "type": "text",
          "default": ""
        },
        {
          "key": "note",
          "label": "补充说明",
          "type": "textarea",
          "default": ""
        }
      ]
    },
    {
      "id": "oval",
      "name": "椭圆区域",
      "color": "#9d8cff",
      "glyph": "◯",
      "defaultShape": "ellipse",
      "description": "椭圆/圆形范围标记（影响半径、感应范围等）。",
      "fields": [
        {
          "key": "role",
          "label": "用途",
          "type": "text",
          "default": ""
        },
        {
          "key": "note",
          "label": "补充说明",
          "type": "textarea",
          "default": ""
        }
      ]
    },
    {
      "id": "route",
      "name": "路线 / 划线",
      "color": "#f78c6c",
      "glyph": "↗",
      "defaultShape": "polyline",
      "description": "折线或连续划线，用来标记路线、连接关系、边界等。",
      "fields": [
        {
          "key": "direction",
          "label": "方向",
          "type": "select",
          "default": "none",
          "options": [
            {
              "value": "none",
              "label": "无方向"
            },
            {
              "value": "forward",
              "label": "单向（尾→头）"
            },
            {
              "value": "both",
              "label": "双向"
            }
          ]
        },
        {
          "key": "note",
          "label": "说明",
          "type": "textarea",
          "default": ""
        }
      ]
    },
    {
      "id": "line",
      "name": "连线 / 箭头",
      "color": "#ffd166",
      "glyph": "→",
      "defaultShape": "line",
      "description": "两点之间的连线或箭头（视线、射程、指向、关联）。",
      "fields": [
        {
          "key": "note",
          "label": "说明",
          "type": "textarea",
          "default": ""
        }
      ]
    },
    {
      "id": "point",
      "name": "点位",
      "color": "#64b5f6",
      "glyph": "●",
      "defaultShape": "point",
      "description": "在地图上标一个点。",
      "fields": [
        {
          "key": "note",
          "label": "说明",
          "type": "textarea",
          "default": ""
        }
      ]
    },
    {
      "id": "note",
      "name": "文字笔记",
      "color": "#b0bec5",
      "glyph": "✎",
      "defaultShape": "point",
      "description": "在某个位置留一段文字说明/批注。",
      "fields": [
        {
          "key": "note",
          "label": "内容",
          "type": "textarea",
          "default": ""
        }
      ]
    },
    {
      "id": "timeline_zone",
      "name": "时间轴区域（剧情过场）",
      "color": "#ffd166",
      "glyph": "⏱",
      "defaultShape": "rect",
      "role": "timeline_region",
      "description": "把一块矩形/椭圆/多边形区域设为时间轴区域。区域内的每条标注都会获得「时间轴」维度（time: {start, duration} 秒），在页面底部时间轴面板里按时间排开、可拖动调整；例如剧情过场/演出分镜的节拍顺序。",
      "fields": [
        {
          "key": "scene",
          "label": "过场 / 时间轴名",
          "type": "text",
          "default": ""
        },
        {
          "key": "sequence",
          "label": "分镜 / 节拍说明",
          "type": "textarea",
          "default": ""
        },
        {
          "key": "note",
          "label": "备注",
          "type": "textarea",
          "default": ""
        }
      ]
    }
  ]
}

export default BASE_TEMPLATE
