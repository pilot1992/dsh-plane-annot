/**
 * Plane annotation (dsh-plane-annot), browser half.
 *
 * A full sidebar page "平面标注" (slot sidebar.panellist + main page keyed
 * `plane-annot`). It edits the Host's board files over same-origin routes:
 *   GET  dsh-plane-annot/projects
 *   GET  dsh-plane-annot/board?project=...
 *   POST dsh-plane-annot/board/save
 *   POST dsh-plane-annot/projects/create
 *   POST dsh-plane-annot/background
 *   GET  dsh-plane-annot/file?project=...&path=...
 *   POST dsh-plane-annot/export
 *
 * Canvas: background image underlay, pan/zoom, grid snap, point / line+arrow /
 * polyline / freehand / rect / ellipse / polygon tools, select/move/edit handles,
 * per-annotation title, description, category, tags, color, layer and extension
 * fields; undo/redo; autosave; SVG / Markdown / JSON export.
 *
 * @module dsh-plane-annot/client
 */
window.__ModuleLoader__.load({
  id: 'dsh-plane-annot',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useRef, useCallback } = React

    const NS = 'plane-annot'
    const ROUTE = 'dsh-plane-annot'
    const PANEL_ID = 'plane-annot'
    const GRAPH_PANEL_ID = 'plane-annot-graph'
    const SHAPE_TOOLS = ['select', 'point', 'line', 'polyline', 'freehand', 'rect', 'ellipse', 'polygon']

    const en = {
      trigger: 'Plane annotation',
      triggerTitle: 'Plane annotation board',
      pageTitle: 'Plane annotation',
      subtitle: 'AI-readable 2D annotation board · background image · regions / lines / points · extensions',
      projectsTitle: 'Boards',
      noProjects: 'No boards yet. Create one below (you may attach a background image).',
      newBoard: 'New board',
      create: 'Create',
      open: 'Open',
      backToBoards: 'All boards',
      refresh: 'Refresh',
      save: 'Save',
      saved: 'Saved',
      saving: 'Saving…',
      dirty: 'Unsaved changes',
      saveFailed: 'Save failed: {message}',
      loading: 'Loading…',
      loadFailed: 'Could not load: {message}',
      retry: 'Retry',
      fieldId: 'Board id (letters, digits, Chinese, _ - .)',
      fieldTitle: 'Title',
      fieldDesc: 'Description',
      fieldExtension: 'Extension',
      fieldWidth: 'Width (px)',
      fieldHeight: 'Height (px)',
      fieldBg: 'Background image (optional)',
      createFailed: 'Create failed: {message}',
      toolSelect: 'Select',
      toolPoint: 'Point',
      toolLine: 'Line / arrow',
      toolPolyline: 'Polyline',
      toolFreehand: 'Freehand',
      toolRect: 'Rect',
      toolEllipse: 'Ellipse',
      toolPolygon: 'Polygon',
      undo: 'Undo',
      redo: 'Redo',
      delete: 'Delete',
      duplicate: 'Duplicate',
      fit: 'Fit view',
      snap: 'Snap grid',
      grid: 'Grid',
      bg: 'Background',
      bgUpload: 'Set background image…',
      bgFailed: 'Background upload failed: {message}',
      exportSvg: 'Export SVG',
      exportMd: 'Export Markdown',
      exportJson: 'Export JSON',
      exported: 'Exported: {path}',
      exportFailed: 'Export failed: {message}',
      exportZip: 'Export bundle (.zip: board + images + agent guide)',
      zipExported: 'Bundle exported: {name}',
      importZip: 'Import bundle (.zip)',
      importing: 'Importing…',
      importZipHint: 'Import a plane-annotation bundle zip as a new project (includes images, extension and an AI reading guide)',
      imported: 'Imported board: {id}',
      importFailed: 'Import failed: {message}',
      categories: 'Categories',
      layers: 'Layers',
      annotations: 'Annotations',
      addLayer: 'Add layer',
      layerName: 'Layer name',
      newLayer: 'New layer…',
      searchPlaceholder: 'Search title / description / props…',
      filterAll: 'All categories',
      emptyList: 'No annotations yet.',
      selectHint: 'Pick a category in the left panel and a tool in the toolbar, then draw on the canvas.',
      hintLine1: 'Polyline / polygon / freehand: click to add vertices; double-click or Enter to finish; Esc cancels; polygon closes near the first point.',
      hintLine2: 'Space + drag or middle mouse: pan · wheel: zoom · select: drag shape/handles, Delete deletes, Ctrl+Z / Ctrl+Y undo/redo.',
      hintLine3: 'Data is readable by the AI: board.json in the project folder; the agent tool plane_annot reads/writes the same data.',
      inspector: 'Inspector',
      noSelection: 'No annotation selected.',
      aTitle: 'Title',
      aCategory: 'Category',
      aDesc: 'Description',
      aTags: 'Tags (comma separated)',
      aColor: 'Color',
      aLayer: 'Layer',
      aGeometry: 'Geometry',
      aProps: 'Extension fields',
      aId: 'ID',
      aCreated: 'Updated',
      defaultTitle: '{name} #{n}',
      deleting: 'Delete this annotation?',
      toastDeleted: 'Annotation deleted',
      toastDuplicated: 'Annotation duplicated',
      toastSaved: 'Saved',
      toastBgSet: 'Background image updated',
      toastBgKeepCanvas: 'Background updated (canvas kept because the board already has annotations)',
      unsavedBg: 'Uploading…',
      coords: 'x {x}, y {y}',
      noBg: 'No background',
      canvasPx: '{w} × {h} px',
      extInherit: 'extends {chain}',
      catCount: '{n}',
      confirmClear: 'Clear all annotations?',
      statusRoot: 'Root: {dir}',
      zoom: '{n}%',
      categoryDefaultHint: 'Default shape: {shape}',
      loadingImage: 'Loading image…',
      imageFailed: 'Could not load background image',
      savedAt: 'saved {time}',
      canvasHint: 'Click legend category to choose what to draw next.',
      toastRefreshed: 'Reloaded',
      cancel: 'Cancel',
      arrow: 'Arrow',
      showHide: 'Show / hide',
      lockLayer: 'Lock (cannot drag)',
      opacity: 'Opacity',
      pickImage: 'Choose image…',
      yes: 'Yes',
      no: 'No',
      items: 'items',
      created: 'Board created',
      boardSettings: 'Board settings',
      boardTitle: 'Title',
      boardDesc: 'Description',
      boardExtension: 'Extension',
      boardWidth: 'Width (px)',
      boardHeight: 'Height (px)',
      close: 'Close',
      conflictMsg: 'Save conflict',
      conflictBanner: 'The board changed on disk (e.g. by AI tools): {message}',
      reloadServer: 'Reload from disk',
      overwriteLocal: 'Overwrite with my copy',
      saveInvalid: 'Save rejected: {message}',
      keyHint: 'Shortcut {key}',
      timelineSection: 'Timeline',
      timelineRegionToggle: 'Timeline region (annotations inside gain a time dimension)',
      timelineRegionHint: 'Timeline region · {n} annotations inside. Drag bars in the timeline panel below to set start/duration.',
      timelineInRegion: 'Inside timeline region: "{name}"',
      timelineAddTime: 'Add to timeline (3 s default)',
      timelineStart: 'Start (s)',
      timelineDuration: 'Duration (s)',
      timelineClearTime: 'Remove time',
      timelineOutside: 'Not inside any timeline region. Toggle "Timeline region" on an area annotation (rect / ellipse / polygon), then place annotations inside it.',
      timelineOutsideHasTime: 'Not inside any timeline region right now (time data kept).',
      offsetSection: 'Offset direction indicator',
      offsetToggle: 'Enable offset indicator (arrow shows which way and how far it moves)',
      offsetDx: 'dx (px, +right)',
      offsetDy: 'dy (px, +down)',
      offsetDistance: 'Distance (px)',
      offsetAngle: 'Angle (°, 0=right, 90=down)',
      offsetHint: 'Current: {text}',
      timelinePanel: 'Timeline',
      timelineTotal: 'Total {n}s',
      timelineAuto: 'Auto schedule',
      timelineAutoHint: 'Lay out the annotations inside this region back-to-back, keeping each duration (3s default)',
      timelineAutoDone: 'Timeline auto-scheduled',
      timelineCollapse: 'Collapse',
      timelineExpand: 'Expand',
      timelineEmpty: 'No timelines yet. Create one with "+ New timeline", then select and reference only the annotations you want (with notes).',
      timelineNoTimed: '{n} annotation(s) have no time yet — use "Auto schedule" or drag them in',
      timelineNoItems: 'No annotations referenced yet — select an annotation and use "+ Reference selected", or right-click an annotation.',
      timelineUntimed: 'No time yet',
      timelineDragHint: 'Drag the bar to change start; drag its right edge to change duration',
      toolLink: 'Link',
      linkPickSource: 'Click the source annotation, then the target annotation to draw an arrow (Esc cancels).',
      linkPickTarget: 'Click the target annotation to finish the arrow (Esc cancels).',
      linkSection: 'Arrow link',
      linkLabel: 'Meaning (what the link means)',
      linkLabelPlaceholder: 'e.g. chases, drops at, unlocks, triggers…',
      linkDescription: 'Details',
      linkDescPlaceholder: 'What this arrow means, why it exists, conditions…',
      linkColor: 'Arrow color',
      linkBidirectional: 'Bidirectional',
      linkDashed: 'Dashed',
      linkSwap: 'Swap direction',
      linkDeselect: 'Deselect',
      linkMeaningHint: 'The meaning and details are written to board.json, tool output, Markdown and SVG so the AI understands the relation.',
      linksSection: 'Arrow links',
      linksNone: 'No arrow links yet. Use the Link tool and click two annotations, or pick a target below and press "Add arrow".',
      linkAdd: 'Add arrow',
      linkPickTargetOption: 'Pick target annotation…',
      linkDefaultLabel: 'related',
      linkFrom: 'From',
      linkTo: 'To',
      toastLinkAdded: 'Arrow link added',
      toastLinkDeleted: 'Arrow link deleted',
      linkBadge: 'link',
      offsetDistanceGrid: 'Distance ({unit})',
      offsetPadHint: 'On the canvas, drag the gold direction pad to change direction only; set the distance numerically below.',
      offsetValues: 'dx={dx} px, dy={dy} px · angle {angle}°',
      offsetBoundHint: 'This offset belongs to the selected annotation only: the arrow, direction pad, drag and delete follow that one annotation.',
      offsetNote: 'Offset note (what is being offset)',
      offsetNotePlaceholder: 'e.g. knockback direction / camera push / object movement path (free text)',
      offsetNoteHint: 'Say what this offset means — what moves or is affected. Generic free text for any use case; shown on the canvas, in exports and AI output. Missing notes get a validation reminder.',
      linkDirOut: 'This annotation → target',
      linkDirIn: 'Target → this annotation',
      linkOpenFrom: 'Edit source annotation',
      linkOpenTo: 'Edit target annotation',
      linkKeepAdding: 'Link tool stays on the source — click more target annotations to fan out; Esc finishes.',
      scrollH: 'Horizontal scroll',
      scopeRoot: 'Map (top level)',
      scopeRootHint: 'Top-level annotations. Double-click a region or select it and press "Enter sub-region" to annotate inside it.',
      scopeHint: 'Sub-region · {n} child annotations (coordinates stay global pixels)',
      scopeUp: '↑ Up one level',
      scopeCrumbHint: 'Switch to this level',
      subRegionSection: 'Sub-region annotations',
      subRegionChildCount: '{n} child annotations',
      enterSubRegion: 'Enter sub-region',
      subRegionHint: 'Inside a sub-region you can draw sub-regions / points / lines, fill fields, edit timelines, offsets and arrow links just like on the whole map. Double-click a region to enter too.',
      parentRegion: 'Parent region',
      parentRegionTop: 'Top level (no parent)',
      movedToScope: 'Moved to the selected parent region',
      toastDeletedWithKids: 'Deleted annotation (and {n} child annotations)',
      timelineEmptyInScope: 'No timelines yet. Create one with "+ New timeline", then select and reference only the annotations you want (with notes).',
      triggerGraph: 'Arrow graph',
      timelineNew: '+ New timeline',
      timelineTitlePlaceholder: 'Timeline title',
      timelineDescPlaceholder: 'Timeline description (optional)',
      timelineDelete: 'Delete timeline',
      timelineDeleteConfirm: 'Delete this timeline? (annotations are kept)',
      timelineRegionLink: 'Linked region (internal references only by default)',
      timelineRegionNone: 'No linked region',
      timelineRefsSection: 'Timeline references',
      timelineRefsNone: 'No timeline references this annotation yet',
      timelineNotePlaceholder: 'Note for this timeline entry',
      timelineAddSelected: '+ Reference selected',
      timelineAddSelectedHint: 'Select an annotation first, then add it to this timeline',
      timelineAddToTimeline: 'Reference in timeline',
      timelineRemoveRef: 'Remove reference',
      timelineItemsTitle: 'Referenced annotations & notes ({n})',
      timelineAdded: 'Referenced in timeline',
      timelineRemoved: 'Removed from timeline',
      timelineCreated: 'Timeline created',
      timelineDeleted: 'Timeline deleted',
      refSection: 'Referenced boards',
      refHint: 'Reference other boards so an agent knows which board to read before modifying this one.',
      refNone: 'No referenced boards yet',
      refTargetLabel: 'Board to reference',
      refTargetNone: '(no other boards)',
      refNotePlaceholder: 'Reference note (e.g. follow its naming/timeline style)',
      refAdd: 'Add reference',
      refDelete: 'Remove reference',
      refOpen: 'Open board',
      refAdded: 'Reference added',
      refRemoved: 'Reference removed',
      refExist: 'That board is already referenced',
      codeCopy: 'Copy code',
      codeCopyFull: 'Copy full ID',
      codeCopied: 'Copied code {code}',
      idCopied: 'Copied full ID: {id}',
      copyFailed: 'Copy failed',
      contextLinkSource: 'Set as arrow source (points to another)',
      contextLinkTarget: 'Set as arrow target (another points here)',
      contextEnterSubregion: 'Enter sub-region',
      contextAddTimeline: 'Reference in timeline "{title}"',
      contextNewTimeline: 'New timeline with this annotation',
      contextAddWaypoint: 'Add bend point here (split into two)',
      contextRemoveWaypoint: 'Remove this bend point',
      contextPaste: 'Paste annotation',
      contextCopy: 'Copy annotation',
      contextCut: 'Cut annotation',
      contextDelete: 'Delete annotation',
      linkPickEnd: 'Click another annotation as the target → points to "{title}"',
      linkPickStart: 'Click another annotation as the source → it points to "{title}"',
      linkPickSame: 'Pick a different annotation',
      linkPickCancelled: 'Link picking cancelled',
      linkPhysical: 'Physical arrow (drawn on map, segmented)',
      linkPhysicalHint: 'Off: only shown in the arrow graph/list. On: drawn on the map; right-click a segment on the canvas to add a bend point.',
      linkWaypointsHint: '{n} bend point(s): right-click a link segment to add one; right-click a bend point to remove it; drag a bend point when the link is selected.',
      linkClearWaypoints: 'Clear bend points',
      linkTargetSearchPlaceholder: 'Search annotation (code / title / id)',
      linkTargetSelected: 'Selected target: {name}',
      linkTargetPickSearch: 'Pick target annotation',
      linkNoMatches: 'No matching annotations',
      linkGraphOnlyTag: 'graph only',
      viewMode: 'View mode',
      editMode: 'Edit mode',
      viewModeHint: 'View mode: view only, cannot select/edit (Tab toggles)',
      viewModeBadge: 'View mode · Tab to edit',
      toastCopied: 'Annotation copied',
      toastCut: 'Annotation cut',
      toastPasted: 'Annotation pasted',
      toastPasteNoClipboard: 'Nothing to paste',
      toastPasteNoCategory: 'Current template has no category {cat}; cannot paste',
      toastDuplicateExact: 'Duplicated exactly (name unchanged)',
      shortcutHints: 'Shortcuts: Enter enter sub-region · Shift+Enter / Alt+← back · T timeline · Tab view/edit · Ctrl+C/X/V copy/cut/paste · Ctrl+Shift+D exact duplicate',
      imagePresetTabTitle: 'New board from image',
      imagePresetMenu: 'New annotation board from this image (right panel)',
      imagePresetHeading: 'New annotation board from referenced image',
      imagePresetIntro: 'The image is loaded; fill in the basics to create a blank board. The image becomes the background and the canvas adopts its size. Annotate it later in "Plane Annotation".',
      imagePresetFieldId: 'Project id',
      imagePresetFieldTitle: 'Title',
      imagePresetFieldDesc: 'Description',
      imagePresetFieldTemplate: 'Template',
      imagePresetCreate: 'Create blank board',
      imagePresetCreating: 'Creating…',
      imagePresetDone: 'Board created: {id} (background set). Open it from the "Plane Annotation" sidebar to continue.',
      imagePresetFailed: 'Create failed: {message}',
      imagePresetNoImage: 'No image data available',
      imagePresetIdRequired: 'Project id is required',
      imagePresetImageLoading: 'Loading image…',
      timelineExternalMode: 'External reference',
      timelineExternalModeHint: 'A timeline linked to a region can reference only annotations inside that region by default. Enable this to add non-descendant annotations as external references.',
      timelineAddSelectedExternal: '+ Reference selected (external)',
      timelineExternalRequired: 'The selected annotation is outside the timeline region; enable External reference to add a non-descendant annotation.',
      timelineExternalTag: 'external',
      timelineExternalHint: 'Outside this timeline region: can only be added as an external reference',
      timelineExternalAdd: 'Add as external',
      timelinePickInternal: 'Inside region (drill down)',
      timelinePickExternal: 'External reference',
      timelinePickPathLabel: 'Hierarchy:',
      timelinePickUp: '↑ Up',
      timelineInternalNone: 'No internal annotations at this level',
      timelineNoExternalMatches: 'No matching external annotations',
      timelineExternalSearchPlaceholder: 'Search external annotations (code / title / id)',
      timelineReferenceThis: 'Reference',
      timelineEnterChildren: 'Enter sub-level ▸ {n}',
      timelineAlreadyReferenced: 'Referenced',
      timelineRegionSelf: 'The linked region itself cannot be a timeline item',
      timelineSelectChildren: 'Select child annotation…',
      timelineChildrenHint: '{n} child annotations inside',
      timelineExternalAdded: 'Added as external reference',
      contextAddExternalTimeline: 'Add as external reference to timeline "{title}"',
      graphTitle: 'Arrow graph',
      graphSubtitle: 'Arrow connections between annotations, shown as a knowledge graph (force-directed)',
      graphProject: 'Board',
      graphStats: '{nodes} annotations · {links} arrows',
      graphIsolated: 'Show isolated annotations',
      graphSearchPlaceholder: 'Search title / description / category',
      graphHint: 'Drag nodes to adjust layout · wheel zoom · drag background to pan · click a node or arrow for details; node size = number of connections.',
      graphFit: 'Fit view',
      graphRefresh: 'Refresh',
      graphLoading: 'Loading…',
      graphLoadFailed: 'Load failed: {message}',
      graphNoProjects: 'No boards yet — create one in the Plane annotation page first.',
      graphEmpty: 'No annotations on this board yet — add them in the Plane annotation page first.',
      graphNoLinks: 'No arrow links on this board yet. Use the Link tool in Plane annotation, or let the AI add them with add_link.',
      graphSelectTitle: 'Knowledge graph',
      graphSelectHint: 'Click a node or an arrow for details; with nothing selected this lists every arrow.',
      graphDegree: 'Connections {n} (out {out} / in {inn})',
      graphOutgoing: 'Outgoing arrows ({n})',
      graphIncoming: 'Incoming arrows ({n})',
      graphNoOutgoing: 'No outgoing arrows',
      graphNoIncoming: 'No incoming arrows',
      graphAllLinks: 'All arrows ({n})',
      graphEditHint: 'Meaning, details, color, bidirectional and dashed can be edited here (autosaved); deleting an arrow syncs back to the board.',
    }
    const zh = {
      trigger: '平面标注',
      triggerTitle: '平面标注板',
      pageTitle: '平面标注',
      subtitle: 'AI 可读的二维标注板 · 背景图垫底 · 区域 / 划线 / 点位 · 支持扩展类别与自定义字段',
      projectsTitle: '标注板',
      noProjects: '还没有标注板。在下面新建一个（可以同时上传背景图）。',
      newBoard: '新建标注板',
      create: '创建',
      open: '打开',
      backToBoards: '全部标注板',
      refresh: '刷新',
      save: '保存',
      saved: '已保存',
      saving: '保存中…',
      dirty: '有未保存改动',
      saveFailed: '保存失败：{message}',
      loading: '加载中…',
      loadFailed: '加载失败：{message}',
      retry: '重试',
      fieldId: '标注板 id（字母数字、中文、_ - .）',
      fieldTitle: '标题',
      fieldDesc: '说明',
      fieldExtension: '扩展',
      fieldWidth: '宽（px）',
      fieldHeight: '高（px）',
      fieldBg: '背景图（可选）',
      createFailed: '创建失败：{message}',
      toolSelect: '选择',
      toolPoint: '点',
      toolLine: '线 / 箭头',
      toolPolyline: '折线',
      toolFreehand: '自由线',
      toolRect: '矩形',
      toolEllipse: '椭圆',
      toolPolygon: '多边形',
      undo: '撤销',
      redo: '重做',
      delete: '删除',
      duplicate: '复制',
      fit: '适应视图',
      snap: '吸附网格',
      grid: '网格',
      bg: '背景',
      bgUpload: '设置背景图…',
      bgFailed: '背景图上传失败：{message}',
      exportSvg: '导出 SVG',
      exportMd: '导出 Markdown',
      exportJson: '导出 JSON',
      exported: '已导出：{path}',
      exportFailed: '导出失败：{message}',
      exportZip: '导出压缩包（含标注板 + 图片 + AI 阅读指南）',
      zipExported: '已导出压缩包：{name}',
      importZip: '导入压缩包',
      importing: '导入中…',
      importZipHint: '导入平面标注压缩包（.zip）为新项目；压缩包自带图片、扩展定义和 AI 阅读指南',
      imported: '已导入标注板：{id}',
      importFailed: '导入失败：{message}',
      categories: '类别（扩展）',
      layers: '图层',
      annotations: '标注列表',
      addLayer: '加图层',
      layerName: '图层名',
      newLayer: '新图层…',
      searchPlaceholder: '搜索标题 / 说明 / 属性…',
      filterAll: '全部类别',
      emptyList: '还没有标注。',
      selectHint: '在左侧类别列表选一个类别、在上方工具栏选一个工具，然后在画布上标注。',
      hintLine1: '折线 / 多边形 / 自由线：单击加点，双击或回车完成，Esc 取消；多边形点回起点附近自动闭合。',
      hintLine2: '空格+拖动或鼠标中键：平移 · 滚轮：缩放 · 选择模式：拖动图形或控制点，Delete 删除，Ctrl+Z / Ctrl+Y 撤销重做。',
      hintLine3: '数据是项目目录里明文可读的 board.json；AI 用 plane_annot 工具读写同一份数据。',
      inspector: '属性检查器',
      noSelection: '未选中标注。',
      aTitle: '标题',
      aCategory: '类别',
      aDesc: '详细说明',
      aTags: '标签（逗号分隔）',
      aColor: '颜色',
      aLayer: '图层',
      aGeometry: '几何 / 坐标',
      aProps: '扩展字段',
      aId: 'ID',
      aCreated: '更新于',
      defaultTitle: '{name} #{n}',
      deleting: '删除这条标注？',
      toastDeleted: '已删除标注',
      toastDuplicated: '已复制标注',
      toastSaved: '已保存',
      toastBgSet: '背景图已更新',
      toastBgKeepCanvas: '背景图已更新（画布上已有标注，保留原画布尺寸）',
      unsavedBg: '上传中…',
      coords: 'x {x}, y {y}',
      noBg: '无背景图',
      canvasPx: '{w} × {h} px',
      extInherit: '继承 {chain}',
      catCount: '{n}',
      confirmClear: '清空所有标注？',
      statusRoot: '根目录：{dir}',
      zoom: '{n}%',
      categoryDefaultHint: '默认形状：{shape}',
      loadingImage: '图片加载中…',
      imageFailed: '背景图加载失败',
      savedAt: '{time} 已保存',
      canvasHint: '点左侧类别决定下一个标注用哪一类。',
      toastRefreshed: '已刷新',
      cancel: '取消',
      arrow: '箭头',
      showHide: '显示/隐藏',
      lockLayer: '锁定（不可拖动）',
      opacity: '透明度',
      pickImage: '选择图片…',
      yes: '是',
      no: '否',
      items: '条',
      created: '已创建标注板',
      boardSettings: '标注板设置',
      boardTitle: '标题',
      boardDesc: '说明',
      boardExtension: '扩展',
      boardWidth: '宽（px）',
      boardHeight: '高（px）',
      close: '关闭',
      conflictMsg: '保存冲突',
      conflictBanner: '磁盘上的标注板已被其他方式修改（例如 AI 工具写入）：{message}',
      reloadServer: '重新加载磁盘版本',
      overwriteLocal: '用本地版本覆盖',
      saveInvalid: '保存被拒绝：{message}',
      keyHint: '快捷键 {key}',
      timelineSection: '时间轴',
      timelineRegionToggle: '作为时间轴区域（区域内的标注获得时间轴维度）',
      timelineRegionHint: '时间轴区域：内含 {n} 条标注。可在下方时间轴面板拖动条形调整开始时间/时长。',
      timelineInRegion: '位于时间轴区域：「{name}」',
      timelineAddTime: '加入时间轴（默认 3 秒）',
      timelineStart: '开始（秒）',
      timelineDuration: '时长（秒）',
      timelineClearTime: '移出时间轴',
      timelineOutside: '不在任何时间轴区域内。先勾选某个矩形/椭圆/多边形区域标注的「作为时间轴区域」，再把它区域内的标注排上时间（例如剧情过场设计）。',
      timelineOutsideHasTime: '当前不在任何时间轴区域内（时间数据保留）。',
      offsetSection: '偏移方向指示',
      offsetToggle: '启用偏移方向指示（箭头标出往哪边移动多少）',
      offsetDx: '横向 dx（px，右为正）',
      offsetDy: '纵向 dy（px，下为正）',
      offsetDistance: '距离（px）',
      offsetAngle: '角度（°，0=右 90=下）',
      offsetHint: '当前：{text}',
      timelinePanel: '时间轴',
      timelineTotal: '总时长 {n}s',
      timelineAuto: '自动排时间',
      timelineAutoHint: '按顺序把区域内标注排成连续时间段（保留各自时长，默认 3 秒）',
      timelineAutoDone: '已自动排好时间轴',
      timelineCollapse: '收起',
      timelineExpand: '展开',
      timelineEmpty: '还没有时间轴。点「＋ 新建时间轴」创建一条独立时间轴，再选中需要的标注并引用进来（可填写说明）；时间轴成员不会按区域自动全收。',
      timelineNoTimed: '有 {n} 条标注未排时间——点「自动排时间」或拖动条形',
      timelineNoItems: '还没有引用标注：选中标注后点「＋ 引用所选标注」，或右键标注加入时间轴',
      timelineUntimed: '未排时间',
      timelineDragHint: '拖条形改开始时间，拖右侧改时长',
      toolLink: '连线',
      linkPickSource: '点击起点标注，再点击终点标注连箭头（Esc 取消）',
      linkPickTarget: '再点击终点标注完成箭头（Esc 取消）',
      linkSection: '箭头连线',
      linkLabel: '语义（连起来是什么意思）',
      linkLabelPlaceholder: '如：会追向 / 掉落于 / 由它解锁 / 触发…',
      linkDescription: '详细说明',
      linkDescPlaceholder: '这条箭头表示什么关系、为什么、触发条件…',
      linkColor: '箭头颜色',
      linkBidirectional: '双向箭头',
      linkDashed: '虚线',
      linkSwap: '交换方向',
      linkDeselect: '取消选中',
      linkMeaningHint: '语义和说明会写进 board.json、工具输出、Markdown 和 SVG，AI 靠它理解两个标注之间的关系。',
      linksSection: '箭头连线',
      linksNone: '还没有箭头连线。用工具栏的「连线」依次点两个标注，或在下面选一个目标标注再点「添加箭头」。',
      linkAdd: '添加箭头',
      linkPickTargetOption: '选择目标标注…',
      linkDefaultLabel: '关联',
      linkFrom: '起点',
      linkTo: '终点',
      toastLinkAdded: '已添加箭头连线',
      toastLinkDeleted: '已删除箭头连线',
      linkBadge: '连线',
      offsetDistanceGrid: '距离（{unit}）',
      offsetPadHint: '画布上拖动金色方向块只改方向；距离用下面的数值设置。',
      offsetValues: 'dx={dx} px，dy={dy} px · 角度 {angle}°',
      offsetBoundHint: '此偏移只属于当前选中的这一条标注：箭头、方向块、拖动、删除都只作用在这条标注上。',
      offsetNote: '偏移说明（说明什么在偏移）',
      offsetNotePlaceholder: '如：玩家被击退的方向 / 镜头推进方向 / 物体移动路径（自由填写）',
      offsetNoteHint: '写清这条偏移指代什么——什么在移动或被影响。自由文本，不限场景；会显示在画布、导出和 AI 输出里；没写说明时 validate 会给提醒。',
      linkDirOut: '本条标注 → 目标',
      linkDirIn: '目标 → 本条标注',
      linkOpenFrom: '编辑起点标注',
      linkOpenTo: '编辑终点标注',
      linkKeepAdding: '连线工具会保留起点，可继续点其他目标标注添加多条箭头；按 Esc 结束。',
      scrollH: '横向滚动',
      scopeRoot: '地图（顶层）',
      scopeRootHint: '顶层标注；双击一个区域或选中区域后点「进入子区域标注」即可查看/编辑区域内部',
      scopeHint: '子区域 · {n} 条子标注（坐标仍是地图全局像素）',
      scopeUp: '↑ 返回上级',
      scopeCrumbHint: '切换到该层',
      subRegionSection: '子区域标注',
      subRegionChildCount: '{n} 条子标注',
      enterSubRegion: '进入子区域标注',
      subRegionHint: '进入后可以像整张地图一样在区域内部画子区域/点位/线、写字段、编辑时间轴、偏移与箭头连线；双击区域也可以进入。',
      parentRegion: '所属父区域',
      parentRegionTop: '顶层地图（无父区域）',
      movedToScope: '已移动到所选父区域',
      toastDeletedWithKids: '已删除标注（含 {n} 条子标注）',
      timelineEmptyInScope: '还没有时间轴。点「＋ 新建时间轴」创建一条独立时间轴，再选中需要的标注并引用进来（可填写说明）。',
      triggerGraph: '箭头图谱',
      timelineNew: '＋ 新建时间轴',
      timelineTitlePlaceholder: '时间轴名称',
      timelineDescPlaceholder: '时间轴说明（可选）',
      timelineDelete: '删除时间轴',
      timelineDeleteConfirm: '删除这条时间轴？（只删时间轴，不删被引用的标注）',
      timelineRegionLink: '关联区域（默认只能引用其内部标注）',
      timelineRegionNone: '不关联区域',
      timelineRefsSection: '时间轴引用',
      timelineRefsNone: '还没有时间轴引用这条标注',
      timelineNotePlaceholder: '时间轴里的说明 / 节拍备注',
      timelineAddSelected: '＋ 引用所选标注',
      timelineAddSelectedHint: '先在画布或列表选中一条标注，再点这里把它引用进当前时间轴',
      timelineAddToTimeline: '引用进时间轴',
      timelineRemoveRef: '移除引用',
      timelineItemsTitle: '引用标注与说明（{n}）',
      timelineAdded: '已引用进时间轴',
      timelineRemoved: '已从时间轴移除引用',
      timelineCreated: '已新建时间轴',
      timelineDeleted: '已删除时间轴',
      refSection: '引用标注板',
      refHint: '引用其它标注板，方便告诉 AI 修改前先参考哪块板（AI 读取本板时会看到这些引用）。',
      refNone: '还没有引用其它标注板',
      refTargetLabel: '要引用的标注板',
      refTargetNone: '（无其它标注板）',
      refNotePlaceholder: '引用说明（例如：参考它的区域命名 / 时间轴写法）',
      refAdd: '添加引用',
      refDelete: '删除引用',
      refOpen: '打开此板',
      refAdded: '已添加引用',
      refRemoved: '已删除引用',
      refExist: '已经引用过该标注板',
      codeCopy: '复制标识码',
      codeCopyFull: '复制完整 ID',
      codeCopied: '已复制标识码 {code}',
      idCopied: '已复制完整 ID：{id}',
      copyFailed: '复制失败',
      contextLinkSource: '设为箭头起点（从它指向别的标注）',
      contextLinkTarget: '设为箭头终点（别的标注指向它）',
      contextEnterSubregion: '进入子区域',
      contextAddTimeline: '引用进当前时间轴「{title}」',
      contextNewTimeline: '新建时间轴并引用它',
      contextAddWaypoint: '在此增加折点（分成两段）',
      contextRemoveWaypoint: '删除该折点',
      contextPaste: '粘贴标注',
      contextCopy: '复制标注',
      contextCut: '剪切标注',
      contextDelete: '删除标注',
      linkPickEnd: '点击另一个标注作为终点 → 指向「{title}」',
      linkPickStart: '点击另一个标注作为起点 → 它指向「{title}」',
      linkPickSame: '请选择另一条标注',
      linkPickCancelled: '已取消箭头选取',
      linkPhysical: '物理箭头（在地图上显示并分段）',
      linkPhysicalHint: '关闭后只在箭头图谱和列表里显示这条关系，不在地图上画箭头。开启后可在画布上右键箭头段增加折点（分段）。',
      linkWaypointsHint: '折点 {n} 个：在画布上右键箭头段可增加折点；右键折点可删除；选中箭头后可拖动折点。',
      linkClearWaypoints: '清除折点',
      linkTargetSearchPlaceholder: '搜索标注（标识码 / 标题 / id）',
      linkTargetSelected: '已选目标：{name}',
      linkTargetPickSearch: '选择目标标注',
      linkNoMatches: '没有匹配的标注',
      linkGraphOnlyTag: '仅图谱',
      viewMode: '查看模式',
      editMode: '编辑模式',
      viewModeHint: '查看模式：只查看地图，不选中 / 不编辑对象（Tab 切换）',
      viewModeBadge: '查看模式 · 按 Tab 返回编辑',
      toastCopied: '已复制标注',
      toastCut: '已剪切标注',
      toastPasted: '已粘贴标注',
      toastPasteNoClipboard: '剪贴板没有标注',
      toastPasteNoCategory: '当前模板没有类别 {cat}，无法粘贴',
      toastDuplicateExact: '已完整复制（不修改名称）',
      shortcutHints: '快捷键：Enter 进入子区域 · Shift+Enter / Alt+← 返回上级 · T 时间轴 · Tab 查看/编辑 · Ctrl+C/X/V 复制/剪切/粘贴 · Ctrl+Shift+D 完整复制',
      imagePresetTabTitle: '用图片新建标注板',
      imagePresetMenu: '用此图片新建标注板（右侧面板）',
      imagePresetHeading: '用引用的图片新建标注板',
      imagePresetIntro: '图片已带入；填写基本配置后创建空白标注板，图片会作为背景图并按图片尺寸设置画布。详细标注稍后在「平面标注」里继续填写。',
      imagePresetFieldId: '项目 id',
      imagePresetFieldTitle: '标题',
      imagePresetFieldDesc: '说明',
      imagePresetFieldTemplate: '模板',
      imagePresetCreate: '创建空白标注板',
      imagePresetCreating: '创建中…',
      imagePresetDone: '已创建标注板：{id}（背景图已设置）。请到左侧「平面标注」打开它继续标注。',
      imagePresetFailed: '创建失败：{message}',
      imagePresetNoImage: '没有可用的图片数据',
      imagePresetIdRequired: '请填写项目 id',
      imagePresetImageLoading: '正在读取图片…',
      timelineExternalMode: '外部引用',
      timelineExternalModeHint: '关联区域的时间轴默认只能引用区域内部的标注；勾选后可以把区域外的非子级标注作为外部引用加入。',
      timelineAddSelectedExternal: '＋ 作为外部引用引用所选',
      timelineExternalRequired: '所选标注不在时间轴区域内部；非子级标注需要开启「外部引用」后才能加入。',
      timelineExternalTag: '外部',
      timelineExternalHint: '不在该时间轴关联区域内：只能作为外部引用加入',
      timelineExternalAdd: '作为外部引用',
      timelinePickInternal: '区域内部（逐层选择）',
      timelinePickExternal: '外部引用',
      timelinePickPathLabel: '层级选择：',
      timelinePickUp: '↑ 返回上级',
      timelineInternalNone: '这个层级没有内部标注了',
      timelineNoExternalMatches: '没有匹配的区域外标注',
      timelineExternalSearchPlaceholder: '搜索区域外标注（标识码 / 标题 / id）',
      timelineReferenceThis: '引用',
      timelineEnterChildren: '进入子级 ▸ {n}',
      timelineAlreadyReferenced: '已引用',
      timelineRegionSelf: '关联区域自身不能作为时间轴条目',
      timelineSelectChildren: '选择子级标注…',
      timelineChildrenHint: '内部还有 {n} 个子级标注',
      timelineExternalAdded: '已作为外部引用加入',
      contextAddExternalTimeline: '作为外部引用加入时间轴「{title}」',
      graphTitle: '箭头图谱',
      graphSubtitle: '用知识图谱（力导向）方式查看标注之间的箭头连接关系',
      graphProject: '标注板',
      graphStats: '{nodes} 个标注 · {links} 条箭头',
      graphIsolated: '显示孤立标注',
      graphSearchPlaceholder: '搜索标题 / 说明 / 类别',
      graphHint: '拖动节点调整布局 · 滚轮缩放 · 拖动空白平移 · 点击节点或箭头查看详情；节点大小表示连接数。',
      graphFit: '适应视图',
      graphRefresh: '刷新',
      graphLoading: '加载中…',
      graphLoadFailed: '加载失败：{message}',
      graphNoProjects: '还没有标注板——请先到「平面标注」页面创建一个。',
      graphEmpty: '这个标注板还没有标注——先到「平面标注」页面画几个。',
      graphNoLinks: '这个标注板还没有箭头连线。在「平面标注」页面用连线工具连两个标注，或让 AI 用 add_link 添加。',
      graphSelectTitle: '知识图谱',
      graphSelectHint: '点一个节点或箭头查看详情；没有选中时这里列出全部箭头。',
      graphDegree: '连接数 {n}（指出 {out} / 指入 {inn}）',
      graphOutgoing: '指出的箭头（{n}）',
      graphIncoming: '指入的箭头（{n}）',
      graphNoOutgoing: '没有向外的箭头',
      graphNoIncoming: '没有指入的箭头',
      graphAllLinks: '全部箭头（{n}）',
      graphEditHint: '箭头语义、说明、颜色、双向、虚线可在这里直接改并自动保存；删除会同步回标注板。',
    }
    const DICTIONARY = { en, zh }
    const DICT_ZH = zh

    function fill(template, values) {
      let out = String(template ?? '')
      if (values && typeof values === 'object') {
        for (const [k, v] of Object.entries(values)) out = out.split(`{${k}}`).join(String(v))
      }
      return out
    }

    function clone(v) {
      return JSON.parse(JSON.stringify(v))
    }
    function nowIso() {
      return new Date().toISOString()
    }
    function round2(n) {
      return Math.round(n * 100) / 100
    }
    function clampNum(v, lo, hi) {
      return Math.min(hi, Math.max(lo, v))
    }

    function glyphColor(hex) {
      const m = /^#([0-9a-fA-F]{6})$/.exec(typeof hex === 'string' ? hex : '')
      if (!m) return '#ffffff'
      const n = parseInt(m[1], 16)
      const r = (n >> 16) & 255
      const g = (n >> 8) & 255
      const b = n & 255
      const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
      return lum > 0.55 ? '#0b0d10' : '#ffffff'
    }

    // ───────────────────────── timeline / offset helpers (client) ─────────────────────────

    function isAreaShape(shape) {
      return !!shape && ['rect', 'ellipse', 'polygon'].includes(shape.kind)
    }

    function shapeAnchor(shape) {
      if (!shape) return { x: 0, y: 0 }
      if (shape.kind === 'point') return { x: shape.x, y: shape.y }
      if (shape.kind === 'line') return { x: (shape.x1 + shape.x2) / 2, y: (shape.y1 + shape.y2) / 2 }
      const b = shapeBounds(shape)
      return { x: b.x + b.w / 2, y: b.y + b.h / 2 }
    }

    function pointInShape(shape, px, py) {
      if (!shape) return false
      if (shape.kind === 'rect') return px >= shape.x && px <= shape.x + shape.w && py >= shape.y && py <= shape.y + shape.h
      if (shape.kind === 'ellipse') {
        const nx = (px - shape.cx) / Math.max(shape.rx, 1e-6)
        const ny = (py - shape.cy) / Math.max(shape.ry, 1e-6)
        return nx * nx + ny * ny <= 1
      }
      if (shape.kind === 'polygon') return pointInPolygon(px, py, shape.points ?? [])
      return false
    }

    function shapeAreaOf(shape) {
      if (!shape) return Infinity
      if (shape.kind === 'rect') return shape.w * shape.h
      if (shape.kind === 'ellipse') return Math.PI * shape.rx * shape.ry
      if (shape.kind === 'polygon') {
        const pts = shape.points ?? []
        let a = 0
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1]
        return Math.abs(a) / 2
      }
      return Infinity
    }

    function timelineViewOf(board) {
      const annById = new Map((board?.annotations ?? []).map(a => [a.id, a]))
      const out = []
      for (const t of (Array.isArray(board?.timelines) ? board.timelines : [])) {
        const timed = []
        const seenAnn = new Set()
        for (const it of (Array.isArray(t.items) ? t.items : [])) {
          const ann = annById.get(it.annotationId)
          if (!ann || seenAnn.has(it.annotationId)) continue
          seenAnn.add(it.annotationId)
          const start = Number.isFinite(Number(it.start)) ? Number(it.start) : 0
          const duration = Number(it.duration) > 0 ? Number(it.duration) : 3
          timed.push({
            ...ann,
            id: ann.id,
            annotationId: ann.id,
            itemId: it.id,
            start,
            duration,
            time: { start, duration },
            timelineNote: typeof it.note === 'string' ? it.note : '',
            timelineId: t.id,
            external: it.external === true,
          })
        }
        timed.sort((a, b) => (a.start - b.start) || (b.duration - a.duration))
        let end = 0
        for (const it of timed) end = Math.max(end, it.start + it.duration)
        const regionId = typeof t.regionId === 'string' ? t.regionId : ''
        const region = regionId !== '' ? (annById.get(regionId) ?? null) : null
        out.push({
          id: t.id, title: t.title || '时间轴', description: t.description ?? '',
          color: t.color || '#ffd166', regionId, region,
          timed, untimed: [], end: round2(end), count: timed.length,
        })
      }
      return out
    }

    function timelineRefsFor(board, annId) {
      const refs = []
      for (const t of (Array.isArray(board?.timelines) ? board.timelines : [])) {
        for (const it of (Array.isArray(t.items) ? t.items : [])) {
          if (it.annotationId !== annId) continue
          refs.push({
            timelineId: t.id, title: t.title || '时间轴', itemId: it.id,
            start: Number(it.start) || 0, duration: Number(it.duration) > 0 ? Number(it.duration) : 3,
            note: typeof it.note === 'string' ? it.note : '',
            external: it.external === true,
          })
        }
      }
      return refs
    }

    /** Internal hierarchy of a timeline region (mirror of host schema.timelineRegionHierarchy). */
    function timelineHierarchyClient(board, regionId) {
      const empty = { ok: false, errors: [], region: null, internalIds: new Set(), parentOf: new Map(), childrenOf: new Map(), byId: new Map() }
      const anns = Array.isArray(board?.annotations) ? board.annotations : []
      const byId = new Map(anns.map(a => [a.id, a]))
      const region = byId.get(regionId)
      if (!region) return { ...empty, errors: [`关联区域不存在：${regionId}`], byId }
      if (!isAreaShape(region.shape)) return { ...empty, region, errors: [`regionId 只能指向矩形/椭圆/多边形区域形状：${regionId}`], byId }
      const areaOf = (shape) => { try { return shapeAreaOf(shape) } catch { return Infinity } }
      const inside = (container, ann) => {
        if (!container || !ann || container.id === ann.id) return false
        try {
          const p = shapeAnchor(ann.shape)
          return pointInShape(container.shape, p.x, p.y)
        } catch { return false }
      }
      const internal = new Set()
      let changed = true
      while (changed) {
        changed = false
        for (const a of anns) {
          if (a.id === regionId || internal.has(a.id)) continue
          const hasParent = typeof a.parentId === 'string' && a.parentId !== '' && byId.has(a.parentId)
          if (hasParent) {
            if (a.parentId === regionId || internal.has(a.parentId)) {
              internal.add(a.id)
              changed = true
            }
            continue
          }
          const containers = [region, ...anns.filter(c => internal.has(c.id) && isAreaShape(c.shape))]
          if (containers.some(c => inside(c, a))) {
            internal.add(a.id)
            changed = true
          }
        }
      }
      const parentOf = new Map()
      for (const a of anns) {
        if (!internal.has(a.id)) continue
        const hasParent = typeof a.parentId === 'string' && a.parentId !== '' && byId.has(a.parentId) && (a.parentId === regionId || internal.has(a.parentId))
        if (hasParent) {
          parentOf.set(a.id, a.parentId)
          continue
        }
        let best = region
        let bestArea = areaOf(region.shape)
        for (const c of anns) {
          if (c.id === a.id || c.id === regionId) continue
          if (!internal.has(c.id) || !isAreaShape(c.shape)) continue
          if (!inside(c, a)) continue
          const ar = areaOf(c.shape)
          if (ar < bestArea || (ar === bestArea && c.id !== regionId && best.id === regionId)) {
            best = c
            bestArea = ar
          }
        }
        parentOf.set(a.id, best.id)
      }
      const childrenOf = new Map()
      for (const a of anns) {
        if (!internal.has(a.id)) continue
        const pid = parentOf.get(a.id) || regionId
        if (!childrenOf.has(pid)) childrenOf.set(pid, [])
        childrenOf.get(pid).push(a.id)
      }
      return { ok: true, errors: [], region, internalIds: internal, parentOf, childrenOf, byId }
    }

    function makeTimelineIdClient(board) {
      const used = new Set((board?.timelines ?? []).map(t => t.id))
      for (let i = 0; i < 40; i += 1) {
        const id = `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
        if (!used.has(id)) return id
      }
      return `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
    }

    function makeTimelineItemIdClient(timeline) {
      const used = new Set((timeline?.items ?? []).map(it => it.id))
      for (let i = 0; i < 40; i += 1) {
        const id = `ti-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
        if (!used.has(id)) return id
      }
      return `ti-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
    }

    function makeReferenceIdClient(board) {
      const used = new Set((board?.references ?? []).map(r => r.id))
      for (let i = 0; i < 40; i += 1) {
        const id = `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
        if (!used.has(id)) return id
      }
      return `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
    }

    function annotationCode(ann) {
      const raw = String(ann?.id ?? ann ?? '')
      const alnum = raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
      return (alnum.slice(-6) || raw.slice(0, 6).toUpperCase())
    }

    async function copyTextToClipboard(text) {
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(text)
          return true
        }
      } catch { /* fall through to legacy path */ }
      try {
        const ta = document.createElement('textarea')
        ta.value = text
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.select()
        const ok = document.execCommand && document.execCommand('copy')
        ta.remove()
        return !!ok
      } catch { return false }
    }

    function fmtT(n) {
      const r = Math.round(Number(n) * 100) / 100
      return Number.isInteger(r) ? String(r) : r.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')
    }

    function timeSpanText(time) {
      if (!time) return ''
      const s = Number(time.start) || 0
      const d = Number(time.duration) || 0
      return `${fmtT(s)}–${fmtT(s + d)}s（${fmtT(d)}s）`
    }

    const OFFSET_DIRS = ['右', '右下', '下', '左下', '左', '左上', '上', '右上']

    function offsetInfoClient(offset, grid) {
      if (!offset) return { dx: 0, dy: 0, distance: 0, angle: 0, dir: '右', gridDistance: 0, note: '' }
      const dx = Number(offset.dx) || 0
      const dy = Number(offset.dy) || 0
      const distance = Math.hypot(dx, dy)
      let angle = Math.atan2(dy, dx) * 180 / Math.PI
      if (Object.is(angle, -0)) angle = 0
      angle = round2(angle)
      const sector = ((Math.round(angle / 45) % 8) + 8) % 8
      const g = grid ?? { cellWidth: 16, cellHeight: 16, label: '格' }
      const cell = ((g.cellWidth || 16) + (g.cellHeight || 16)) / 2
      return { dx, dy, distance: round2(distance), angle, dir: OFFSET_DIRS[sector], gridDistance: cell > 0 ? round2(distance / cell) : 0, note: typeof offset.note === 'string' ? offset.note.trim() : '' }
    }

    function offsetShortText(offset, grid) {
      const oi = offsetInfoClient(offset, grid)
      return `向${oi.dir} ${fmtT(oi.distance)}px` + (oi.gridDistance > 0 ? `（≈${fmtT(oi.gridDistance)}${(grid?.label || '格')}）` : '') + ` ${fmtT(oi.angle)}°`
    }

    function offsetFullText(offset, grid) {
      const oi = offsetInfoClient(offset, grid)
      return (oi.note !== '' ? `「${oi.note}」— ` : '') + `向${oi.dir}移动 ${fmtT(oi.distance)}px` + (oi.gridDistance > 0 ? `（≈ ${fmtT(oi.gridDistance)}${(grid?.label || '格')}）` : '') +
        ` · dx=${oi.dx >= 0 ? '+' : ''}${fmtT(oi.dx)}, dy=${oi.dy >= 0 ? '+' : ''}${fmtT(oi.dy)} · 方向 ${fmtT(oi.angle)}°（${oi.dir}）`
    }

    /** Screen-space position of the draggable direction pad (fixed ring radius around the anchor). */
    function offsetPadPos(shape, offset, scale, tx, ty) {
      const anchor = shapeAnchor(shape)
      const ax = anchor.x * scale + tx
      const ay = anchor.y * scale + ty
      let dx = Number(offset?.dx) || 0
      let dy = Number(offset?.dy) || 0
      let len = Math.hypot(dx, dy)
      if (len < 1e-6) { dx = 1; dy = 0; len = 1 }
      const ring = 62
      return { x: ax + (dx / len) * ring, y: ay + (dy / len) * ring, ax, ay }
    }

    /** Straight-segment path for a physical link: from anchor → waypoints → to anchor. */
    function linkPathPoints(fromShape, toShape, waypoints) {
      const p0 = shapeAnchor(fromShape)
      const p2 = shapeAnchor(toShape)
      const pts = [p0]
      for (const w of (Array.isArray(waypoints) ? waypoints : [])) {
        const wx = Number(w?.x)
        const wy = Number(w?.y)
        if (Number.isFinite(wx) && Number.isFinite(wy)) pts.push({ x: wx, y: wy })
      }
      pts.push(p2)
      return pts
    }

    function polylineLength(pts) {
      let len = 0
      for (let i = 1; i < pts.length; i += 1) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)
      return len
    }

    function polylinePointAt(pts, t) {
      const total = polylineLength(pts)
      if (total <= 1e-9 || pts.length === 0) return { x: pts[0]?.x ?? 0, y: pts[0]?.y ?? 0 }
      let target = Math.max(0, Math.min(1, t)) * total
      for (let i = 1; i < pts.length; i += 1) {
        const seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)
        if (target <= seg || i === pts.length - 1) {
          const u = seg > 1e-9 ? Math.max(0, Math.min(1, target / seg)) : 0
          return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * u, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * u }
        }
        target -= seg
      }
      return { x: pts[pts.length - 1].x, y: pts[pts.length - 1].y }
    }

    function polylineMid(pts) {
      return polylinePointAt(pts, 0.5)
    }

    /** Return the top-most physical link whose segments (away from endpoints) are within tol of world point. */
    function linkHitTest(board, p, tol, allowedIds = null) {
      const map = new Map((board?.annotations ?? []).map(a => [a.id, a]))
      const hidden = new Set((board?.layers ?? []).filter(l => l.visible === false).map(l => l.id))
      const links = board?.links ?? []
      for (let li = links.length - 1; li >= 0; li -= 1) {
        const link = links[li]
        if (link.physical === false) continue
        const from = map.get(link.from)
        const to = map.get(link.to)
        if (!from || !to) continue
        if (allowedIds && (!allowedIds.has(link.from) || !allowedIds.has(link.to))) continue
        if (hidden.has(from.layer) || hidden.has(to.layer)) continue
        const pts = linkPathPoints(from.shape, to.shape, link.waypoints)
        let prev = polylinePointAt(pts, 0.10)
        for (let i = 1; i <= 14; i += 1) {
          const cur = polylinePointAt(pts, 0.10 + (i / 14) * 0.80)
          if (distPointSeg(p.x, p.y, prev.x, prev.y, cur.x, cur.y) <= tol) return link
          prev = cur
        }
      }
      return null
    }

    /** Find the physical link segment under world point for context menus (insertion index = segment index). */
    function linkSegmentHit(board, p, tol, allowedIds = null) {
      const map = new Map((board?.annotations ?? []).map(a => [a.id, a]))
      const hidden = new Set((board?.layers ?? []).filter(l => l.visible === false).map(l => l.id))
      const links = board?.links ?? []
      for (let li = links.length - 1; li >= 0; li -= 1) {
        const link = links[li]
        if (link.physical === false) continue
        const from = map.get(link.from)
        const to = map.get(link.to)
        if (!from || !to) continue
        if (allowedIds && (!allowedIds.has(link.from) || !allowedIds.has(link.to))) continue
        if (hidden.has(from.layer) || hidden.has(to.layer)) continue
        const pts = linkPathPoints(from.shape, to.shape, link.waypoints)
        for (let i = 1; i < pts.length; i += 1) {
          if (distPointSeg(p.x, p.y, pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y) <= tol) {
            return { link, segmentIndex: i - 1 }
          }
        }
      }
      return null
    }

    function makeLinkIdClient() {
      return `l-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
    }

    /** Keep the view inside the board when zoomed; center the axis when the board fits. */
    function clampViewToContent(view, board, vw, vh) {
      if (!board) return view
      const cw = Math.max(1, board.canvas.width * view.scale)
      const ch = Math.max(1, board.canvas.height * view.scale)
      const overX = cw - vw
      const overY = ch - vh
      return {
        scale: view.scale,
        tx: overX > 1 ? clampNum(view.tx, -overX, 0) : (vw - cw) / 2,
        ty: overY > 1 ? clampNum(view.ty, -overY, 0) : (vh - ch) / 2,
      }
    }

    /** Find the owner annotation of an offset arrow under the world point (middle part of anchor→tip). */
    function offsetHitTest(board, p, tol, allowedIds = null) {
      const hidden = new Set((board?.layers ?? []).filter(l => l.visible === false).map(l => l.id))
      const list = (board?.annotations ?? []).filter(a => a.offset && !hidden.has(a.layer) && (!allowedIds || allowedIds.has(a.id))).slice().reverse()
      for (const ann of list) {
        const anchor = shapeAnchor(ann.shape)
        const ex = anchor.x + Number(ann.offset.dx || 0)
        const ey = anchor.y + Number(ann.offset.dy || 0)
        if (Math.hypot(p.x - anchor.x, p.y - anchor.y) <= tol * 1.6) continue
        if (Math.hypot(p.x - ex, p.y - ey) <= tol * 0.8) continue
        if (distPointSeg(p.x, p.y, anchor.x, anchor.y, ex, ey) <= tol * 1.1) return ann
      }
      return null
    }

    async function getJson(route) {
      const response = await fetch(`${ROUTE}/${route}`, { credentials: 'same-origin', cache: 'no-store' })
      let data = null
      try { data = await response.json() } catch { data = null }
      if (!response.ok || data === null || data.ok === false) {
        throw new Error(data?.error ?? `HTTP ${response.status}`)
      }
      return data
    }
    async function postJson(route, body) {
      const response = await fetch(`${ROUTE}/${route}`, {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body ?? {}),
      })
      let data = null
      try { data = await response.json() } catch { data = null }
      if (!response.ok || data === null || data.ok === false) {
        const err = new Error(data?.error ?? (Array.isArray(data?.errors) ? data.errors.join('；') : `HTTP ${response.status}`))
        err.code = data?.code ?? ''
        err.status = response.status
        err.data = data
        throw err
      }
      return data
    }

    // ───────────────────────── geometry helpers (client) ─────────────────────────

    function shapeBounds(shape) {
      if (!shape) return { x: 0, y: 0, w: 0, h: 0 }
      if (shape.kind === 'point') return { x: shape.x, y: shape.y, w: 0, h: 0 }
      if (shape.kind === 'line') return { x: Math.min(shape.x1, shape.x2), y: Math.min(shape.y1, shape.y2), w: Math.abs(shape.x2 - shape.x1), h: Math.abs(shape.y2 - shape.y1) }
      if (shape.kind === 'rect') return { x: shape.x, y: shape.y, w: shape.w, h: shape.h }
      if (shape.kind === 'ellipse') return { x: shape.cx - shape.rx, y: shape.cy - shape.ry, w: shape.rx * 2, h: shape.ry * 2 }
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
      for (const [x, y] of shape.points ?? []) {
        if (x < minX) minX = x
        if (y < minY) minY = y
        if (x > maxX) maxX = x
        if (y > maxY) maxY = y
      }
      if (!Number.isFinite(minX)) return { x: 0, y: 0, w: 0, h: 0 }
      return { x: minX, y: minY, w: maxX - minX, h: maxY - minY }
    }

    function labelAnchor(shape) {
      if (shape.kind === 'point') return { x: shape.x + 9, y: shape.y - 9 }
      const b = shapeBounds(shape)
      return { x: b.x + 3, y: b.y - 5 }
    }

    function distPointSeg(px, py, ax, ay, bx, by) {
      const dx = bx - ax, dy = by - ay
      const len2 = dx * dx + dy * dy
      let t = len2 <= 1e-9 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2
      t = clampNum(t, 0, 1)
      const cx = ax + dx * t, cy = ay + dy * t
      return Math.hypot(px - cx, py - cy)
    }

    function pointInPolygon(px, py, pts) {
      let inside = false
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1]
        const hit = ((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-9) + xi)
        if (hit) inside = !inside
      }
      return inside
    }

    function hitShape(shape, px, py, tol) {
      if (!shape) return { hit: false }
      if (shape.kind === 'point') return { hit: Math.hypot(px - shape.x, py - shape.y) <= tol + 5, inside: false }
      if (shape.kind === 'line') return { hit: distPointSeg(px, py, shape.x1, shape.y1, shape.x2, shape.y2) <= tol, inside: false }
      if (shape.kind === 'rect') {
        const inside = px >= shape.x && px <= shape.x + shape.w && py >= shape.y && py <= shape.y + shape.h
        const nearEdge = distPointSeg(px, py, shape.x, shape.y, shape.x + shape.w, shape.y) <= tol
          || distPointSeg(px, py, shape.x + shape.w, shape.y, shape.x + shape.w, shape.y + shape.h) <= tol
          || distPointSeg(px, py, shape.x + shape.w, shape.y + shape.h, shape.x, shape.y + shape.h) <= tol
          || distPointSeg(px, py, shape.x, shape.y + shape.h, shape.x, shape.y) <= tol
        return { hit: nearEdge, inside }
      }
      if (shape.kind === 'ellipse') {
        const nx = (px - shape.cx) / Math.max(shape.rx, 1e-6)
        const ny = (py - shape.cy) / Math.max(shape.ry, 1e-6)
        const d = Math.hypot(nx, ny)
        const ringTol = tol / Math.max(1e-6, Math.min(shape.rx, shape.ry))
        return { hit: Math.abs(d - 1) <= ringTol, inside: d <= 1 }
      }
      const pts = shape.points ?? []
      for (let i = 0; i + 1 < pts.length; i += 1) {
        if (distPointSeg(px, py, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]) <= tol) return { hit: true, inside: false }
      }
      if (shape.kind === 'polygon' && pts.length >= 3) {
        if (distPointSeg(px, py, pts[pts.length - 1][0], pts[pts.length - 1][1], pts[0][0], pts[0][1]) <= tol) return { hit: true, inside: false }
        return { hit: false, inside: pointInPolygon(px, py, pts) }
      }
      return { hit: false, inside: false }
    }

    function handlesOf(shape) {
      if (!shape) return []
      if (shape.kind === 'point') return [{ id: 'p', x: shape.x, y: shape.y }]
      if (shape.kind === 'line') return [{ id: 'a', x: shape.x1, y: shape.y1 }, { id: 'b', x: shape.x2, y: shape.y2 }]
      if (shape.kind === 'rect') return [
        { id: 'nw', x: shape.x, y: shape.y }, { id: 'ne', x: shape.x + shape.w, y: shape.y },
        { id: 'se', x: shape.x + shape.w, y: shape.y + shape.h }, { id: 'sw', x: shape.x, y: shape.y + shape.h },
      ]
      if (shape.kind === 'ellipse') return [
        { id: 'l', x: shape.cx - shape.rx, y: shape.cy }, { id: 'r', x: shape.cx + shape.rx, y: shape.cy },
        { id: 't', x: shape.cx, y: shape.cy - shape.ry }, { id: 'b', x: shape.cx, y: shape.cy + shape.ry },
      ]
      return (shape.points ?? []).map((p, i) => ({ id: `v${i}`, x: p[0], y: p[1] }))
    }

    function moveShapeBy(shape, dx, dy) {
      if (shape.kind === 'point') return { ...shape, x: round2(shape.x + dx), y: round2(shape.y + dy) }
      if (shape.kind === 'line') return { ...shape, x1: round2(shape.x1 + dx), y1: round2(shape.y1 + dy), x2: round2(shape.x2 + dx), y2: round2(shape.y2 + dy) }
      if (shape.kind === 'rect') return { ...shape, x: round2(shape.x + dx), y: round2(shape.y + dy) }
      if (shape.kind === 'ellipse') return { ...shape, cx: round2(shape.cx + dx), cy: round2(shape.cy + dy) }
      return { ...shape, points: (shape.points ?? []).map(([x, y]) => [round2(x + dx), round2(y + dy)]) }
    }

    /** All descendant ids of a parent annotation (cycle-safe). */
    function descendantsOf(board, id) {
      const out = new Set()
      let changed = true
      while (changed) {
        changed = false
        for (const a of board?.annotations ?? []) {
          if (!a || !a.id || a.id === id || out.has(a.id)) continue
          if (a.parentId && (a.parentId === id || out.has(a.parentId))) {
            out.add(a.id)
            changed = true
          }
        }
      }
      return out
    }

    /** Translate all descendants of rootId inside a mutable board copy by (dx, dy). */
    function translateDescendantsClient(board, rootId, dx, dy) {
      if (!board || (Math.abs(dx) < 1e-9 && Math.abs(dy) < 1e-9)) return 0
      const kids = descendantsOf(board, rootId)
      if (kids.size === 0) return 0
      let n = 0
      for (const a of board.annotations ?? []) {
        if (!kids.has(a.id)) continue
        a.shape = moveShapeBy(a.shape, dx, dy)
        n += 1
      }
      return n
    }

    /** If after is a pure translation of before (same kind & geometry), return {dx,dy}; otherwise null. */
    function shapeTranslationClient(before, after) {
      if (!before || !after || before.kind !== after.kind) return null
      if (before.kind === 'point') return { dx: after.x - before.x, dy: after.y - before.y }
      if (before.kind === 'line') {
        const dx1 = after.x1 - before.x1
        const dy1 = after.y1 - before.y1
        if (Math.abs((after.x2 - before.x2) - dx1) > 1e-6 || Math.abs((after.y2 - before.y2) - dy1) > 1e-6) return null
        return { dx: dx1, dy: dy1 }
      }
      if (before.kind === 'rect') {
        if (Math.abs(before.w - after.w) > 1e-6 || Math.abs(before.h - after.h) > 1e-6) return null
        return { dx: after.x - before.x, dy: after.y - before.y }
      }
      if (before.kind === 'ellipse') {
        if (Math.abs(before.rx - after.rx) > 1e-6 || Math.abs(before.ry - after.ry) > 1e-6) return null
        return { dx: after.cx - before.cx, dy: after.cy - before.cy }
      }
      const bp = before.points ?? []
      const ap = after.points ?? []
      if (bp.length === 0 || bp.length !== ap.length) return null
      const dx = ap[0][0] - bp[0][0]
      const dy = ap[0][1] - bp[0][1]
      for (let i = 1; i < bp.length; i += 1) {
        if (Math.abs((ap[i][0] - bp[i][0]) - dx) > 1e-6 || Math.abs((ap[i][1] - bp[i][1]) - dy) > 1e-6) return null
      }
      return { dx, dy }
    }

    /** Fit a world-space rectangle into the viewport with padding. */
    function fitBoundsToView(bounds, size, pad = 42) {
      const cw = Math.max(50, size.w)
      const ch = Math.max(50, size.h)
      const bw = Math.max(8, bounds.w)
      const bh = Math.max(8, bounds.h)
      const scale = clampNum(Math.min((cw - pad * 2) / bw, (ch - pad * 2) / bh), 0.02, 12)
      return {
        scale,
        tx: cw / 2 - (bounds.x + bw / 2) * scale,
        ty: ch / 2 - (bounds.y + bh / 2) * scale,
      }
    }

    function moveHandle(shape, handleId, px, py) {
      if (shape.kind === 'point') return { ...shape, x: round2(px), y: round2(py) }
      if (shape.kind === 'line') {
        if (handleId === 'a') return { ...shape, x1: round2(px), y1: round2(py) }
        return { ...shape, x2: round2(px), y2: round2(py) }
      }
      if (shape.kind === 'rect') {
        let x0 = shape.x, y0 = shape.y, x1 = shape.x + shape.w, y1 = shape.y + shape.h
        if (handleId === 'nw') { x0 = px; y0 = py }
        if (handleId === 'ne') { x1 = px; y0 = py }
        if (handleId === 'se') { x1 = px; y1 = py }
        if (handleId === 'sw') { x0 = px; y1 = py }
        return { ...shape, x: round2(Math.min(x0, x1)), y: round2(Math.min(y0, y1)), w: round2(Math.max(4, Math.abs(x1 - x0))), h: round2(Math.max(4, Math.abs(y1 - y0))) }
      }
      if (shape.kind === 'ellipse') {
        if (handleId === 'l') return { ...shape, rx: round2(Math.max(4, Math.abs(shape.cx - px))) }
        if (handleId === 'r') return { ...shape, rx: round2(Math.max(4, Math.abs(px - shape.cx))) }
        if (handleId === 't') return { ...shape, ry: round2(Math.max(4, Math.abs(shape.cy - py))) }
        if (handleId === 'b') return { ...shape, ry: round2(Math.max(4, Math.abs(py - shape.cy))) }
        return shape
      }
      const idx = Number(String(handleId).slice(1))
      const pts = (shape.points ?? []).map((p, i) => (i === idx ? [round2(px), round2(py)] : p))
      return { ...shape, points: pts }
    }

    // ───────────────────────── CSS ─────────────────────────

    const CSS_TEXT = `
.pan-page { position:relative; box-sizing:border-box; display:flex; flex-direction:column; width:100%; height:100%; min-height:0; overflow:hidden; background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-primary); font-size:13px; line-height:1.5; }
.pan-top { flex:none; display:flex; align-items:center; gap:8px; padding:10px 14px; border-bottom:0.5px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1)); flex-wrap:wrap; }
.pan-brand { display:flex; flex-direction:column; margin-right: 6px; min-width:150px; }
.pan-brand-title { font-size:16px; font-weight:600; line-height:22px; }
.pan-brand-sub { font-size:11px; color:var(--dsw-alias-label-secondary); line-height:15px; }
.pan-btn { display:inline-flex; align-items:center; justify-content:center; gap:4px; height:28px; padding:0 10px; border-radius:var(--dsw-radius-sm, 8px); border:0.5px solid var(--dsw-alias-border-l1); background:transparent; color:var(--dsw-alias-label-primary); font-size:12px; cursor:pointer; white-space:nowrap; font-family:inherit; }
.pan-btn:hover:not(:disabled) { background:var(--dsw-alias-interactive-bg-hover); }
.pan-btn:disabled { opacity:0.45; cursor:default; }
.pan-btn.primary { background:var(--dsw-alias-brand-primary); border-color:transparent; color:var(--dsw-alias-label-primary-foreground, #ffffff); }
.pan-btn.primary:hover:not(:disabled) { background:var(--dsw-alias-brand-primary); opacity:0.9; }
.pan-btn.danger { color:var(--dsw-alias-state-error-primary); }
.pan-btn.active { background:var(--dsw-alias-brand-primary); color:var(--dsw-alias-label-primary-foreground, #ffffff); border-color:transparent; }
.pan-btn:focus-visible, .pan-input:focus-visible, .pan-select:focus-visible, .pan-textarea:focus-visible { outline:var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary)); outline-offset:1px; }
.pan-select { height:28px; padding:0 8px; border-radius:var(--dsw-radius-sm, 8px); border:0.5px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-primary); font-size:12px; max-width:220px; min-width:0; font-family:inherit; box-sizing:border-box; }
.pan-left .pan-select, .pan-right .pan-select { width:100%; max-width:100%; }
.pan-page input[type=checkbox], .pan-page input[type=range] { accent-color:var(--dsw-alias-brand-primary); }
.pan-input { height:28px; padding:0 8px; border-radius:var(--dsw-radius-sm, 8px); border:0.5px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-primary); font-size:12px; min-width:0; font-family:inherit; }
.pan-textarea { width:100%; min-height:64px; padding:6px 8px; border-radius:var(--dsw-radius-sm, 8px); border:0.5px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-primary); font-size:12px; resize:vertical; box-sizing:border-box; font-family:inherit; line-height:1.5; }
.pan-status { font-size:11px; color:var(--dsw-alias-label-secondary); margin-left:auto; display:flex; align-items:center; gap:8px; }
.pan-status .err { color:var(--dsw-alias-state-error-primary); }
.pan-status .ok { color:var(--dsw-alias-state-success-primary); }
.pan-status .dirty { color:var(--dsw-alias-state-warn-primary); }
.pan-spacer { flex:1 1 auto; }
.pan-main { flex:1 1 auto; min-height:0; display:flex; }
.pan-left { flex:none; width:218px; min-height:0; overflow-y:auto; padding:10px; box-sizing:border-box; border-right:0.5px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1)); display:flex; flex-direction:column; gap:8px; }
.pan-cats { flex:none; max-height:30vh; overflow-y:auto; display:flex; flex-direction:column; gap:2px; padding-right:2px; }
.pan-layers { flex:none; max-height:17vh; overflow-y:auto; padding-right:2px; }
.pan-list-wrap { flex:1 1 auto; min-height:130px; overflow-y:auto; padding-right:2px; }
.pan-settings { flex:none; display:flex; align-items:flex-end; gap:8px; flex-wrap:wrap; padding:8px 14px; border-bottom:0.5px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1)); }
.pan-conflict { flex:none; display:flex; align-items:center; gap:10px; flex-wrap:wrap; padding:6px 14px; border-bottom:0.5px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1)); color:var(--dsw-alias-state-warn-primary); font-size:12px; }
.pan-bg-msg { position:absolute; top:10px; left:50%; transform:translateX(-50%); padding:3px 10px; border-radius:6px; background:rgba(0,0,0,0.62); color:#f0f0f0; font-size:11px; pointer-events:none; z-index:3; }
.pan-timeline { flex:none; border-top:0.5px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1)); padding:6px 10px 8px; display:flex; flex-direction:column; gap:4px; min-height:0; }
.pan-timeline-empty { flex:none; padding:5px 12px; border-top:0.5px solid var(--dsw-alias-border-l1); color:var(--dsw-alias-label-secondary); font-size:11px; line-height:16px; background:var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1)); }
.pan-timeline-head { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
.pan-timeline-body { position:relative; padding-top:15px; }
.pan-timeline-ruler { position:relative; height:13px; margin:0 8px; border-bottom:0.5px solid var(--dsw-alias-border-l1); }
.pan-timeline-tick { position:absolute; top:0; transform:translateX(-50%); font-size:10px; line-height:13px; color:var(--dsw-alias-label-secondary); white-space:nowrap; font-variant-numeric:tabular-nums; }
.pan-timeline-track { position:relative; height:36px; margin:6px 8px 0; border-radius:var(--dsw-radius-sm, 8px); background:var(--dsw-alias-bg-layer-1); border:0.5px solid var(--dsw-alias-border-l1); overflow:hidden; }
.pan-bar { position:absolute; top:4px; bottom:4px; min-width:14px; border-radius:5px; display:flex; align-items:center; gap:2px; padding:0 7px; box-sizing:border-box; color:#0b0d10; font-size:10px; font-weight:600; cursor:grab; overflow:hidden; touch-action:none; border:1px solid rgba(0,0,0,0.35); user-select:none; }
.pan-bar.active { outline:2px solid var(--dsw-alias-label-primary); outline-offset:-1px; }
.pan-bar-label { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; pointer-events:none; }
.pan-bar-handle { position:absolute; right:0; top:0; bottom:0; width:8px; cursor:ew-resize; background:rgba(0,0,0,0.28); }
.pan-timeline-empty-hint { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; font-size:11px; color:var(--dsw-alias-label-secondary); text-align:center; padding:0 8px; }
.pan-timeline-untimed { display:flex; align-items:center; gap:4px; flex-wrap:wrap; margin:4px 8px 0; }
.pan-anno-timeline { flex:none; width:7px; height:7px; border-radius:2px; background:#ffd166; }
.pan-center { flex:1 1 auto; min-width:0; min-height:0; display:flex; flex-direction:column; position:relative; }
.pan-tools { flex:none; display:flex; align-items:center; gap:4px; padding:6px 8px; border-bottom:0.5px solid var(--dsw-alias-border-l1); flex-wrap:wrap; }
.pan-tool-sep { width:1px; height:18px; background:var(--dsw-alias-border-l1); margin:0 4px; }
.pan-canvas-wrap { flex:1 1 auto; min-height:0; position:relative; overflow:hidden; background:var(--dsw-alias-bg-layer-1); }
.pan-canvas { position:absolute; inset:0; width:100%; height:100%; display:block; touch-action:none; cursor:crosshair; }
    .pan-canvas-wrap.with-hscroll .pan-canvas { height:calc(100% - 16px); }
    .pan-canvas-wrap.with-vscroll .pan-canvas { width:calc(100% - 16px); }
    .pan-canvas-wrap.view-only .pan-canvas { cursor:grab; }
.pan-canvas.tool-select { cursor:default; }
.pan-canvas.space-pan { cursor:grab; }
.pan-canvas.space-pan:active { cursor:grabbing; }
.pan-canvas.panning { cursor:grabbing; }
.pan-right { flex:none; width:300px; min-height:0; overflow-y:auto; padding:10px; box-sizing:border-box; border-left:0.5px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1)); display:flex; flex-direction:column; gap:8px; }
.pan-right.wide { width:320px; }
.pan-sec-title { font-size:11px; font-weight:600; letter-spacing:0.03em; color:var(--dsw-alias-label-secondary); margin:2px 0 2px; display:flex; align-items:center; justify-content:space-between; gap:6px; }
.pan-field { display:flex; flex-direction:column; gap:3px; font-size:11px; color:var(--dsw-alias-label-secondary); }
.pan-row { display:flex; align-items:center; gap:6px; }
.pan-row.wrap { flex-wrap:wrap; }
.pan-grid2 { display:grid; grid-template-columns:1fr 1fr; gap:6px; }
.pan-hint { margin:0; color:var(--dsw-alias-label-secondary); font-size:11px; line-height:16px; }
.pan-cat { display:flex; align-items:center; gap:6px; padding:4px 6px; border-radius:var(--dsw-radius-sm, 8px); cursor:pointer; border:0.5px solid transparent; font-size:12px; }
.pan-cat:hover { background:var(--dsw-alias-interactive-bg-hover); }
.pan-cat.active { border-color:var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-layer-1); }
.pan-cat-swatch { flex:none; width:16px; height:16px; border-radius:4px; display:flex; align-items:center; justify-content:center; font-size:10px; color:#0b0d10; font-weight:700; }
.pan-cat-name { flex:1 1 auto; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.pan-cat-count { flex:none; font-size:10px; color:var(--dsw-alias-label-secondary); font-variant-numeric:tabular-nums; }
.pan-layer { display:flex; align-items:center; gap:6px; font-size:12px; padding:3px 2px; }
.pan-layer input[type=checkbox] { accent-color:var(--dsw-alias-brand-primary); margin:0; }
.pan-layer-name { flex:1 1 auto; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.pan-anno-list { display:flex; flex-direction:column; gap:2px; }
.pan-anno { display:flex; align-items:center; gap:6px; padding:4px 6px; border-radius:var(--dsw-radius-sm, 8px); cursor:pointer; border:0.5px solid transparent; font-size:12px; }
.pan-anno:hover { background:var(--dsw-alias-interactive-bg-hover); }
.pan-anno.active { border-color:var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-layer-1); }
.pan-anno-dot { flex:none; width:8px; height:8px; border-radius:50%; }
.pan-anno-title { flex:1 1 auto; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.pan-anno-cat { flex:none; font-size:10px; color:var(--dsw-alias-label-secondary); max-width:78px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.pan-empty { color:var(--dsw-alias-label-secondary); font-size:12px; padding:8px 2px; line-height:1.6; }
.pan-coords { position:absolute; left:10px; bottom:24px; padding:2px 8px; border-radius:6px; background:rgba(0,0,0,0.55); color:#e6e6e6; font-size:11px; pointer-events:none; font-variant-numeric:tabular-nums; z-index:2; }
.pan-zoom { position:absolute; right:22px; bottom:24px; padding:2px 8px; border-radius:6px; background:rgba(0,0,0,0.55); color:#e6e6e6; font-size:11px; pointer-events:none; font-variant-numeric:tabular-nums; z-index:2; }
    .pan-hscroll { position:absolute; left:4px; right:4px; bottom:1px; height:12px; z-index:4; border-radius:6px; background:rgba(20,24,30,0.72); border:0.5px solid var(--dsw-alias-border-l1); cursor:pointer; touch-action:none; }
    .pan-vscroll { position:absolute; right:1px; top:4px; bottom:18px; width:12px; z-index:4; border-radius:6px; background:rgba(20,24,30,0.72); border:0.5px solid var(--dsw-alias-border-l1); cursor:pointer; touch-action:none; }
    .pan-canvas-wrap.with-vscroll .pan-hscroll { right:18px; }
    .pan-canvas-wrap:not(.with-hscroll) .pan-vscroll { bottom:4px; }
.pan-scroll-thumb { position:absolute; border-radius:6px; background:var(--dsw-alias-label-secondary); opacity:0.6; cursor:grab; }
.pan-scroll-thumb:hover { opacity:0.9; }
.pan-hscroll .pan-scroll-thumb { top:1px; bottom:1px; }
.pan-vscroll .pan-scroll-thumb { left:1px; right:1px; }
.pan-toast { position:absolute; right:14px; bottom:14px; max-width:420px; padding:8px 12px; border-radius:var(--dsw-radius-md, 8px); background:rgba(12,14,18,0.92); color:#f0f0f0; font-size:12px; z-index:5; box-shadow:0 4px 18px rgba(0,0,0,0.35); overflow-wrap:anywhere; }
.pan-projects { flex:1 1 auto; overflow-y:auto; padding:18px 22px; box-sizing:border-box; }
.pan-projects h2 { font-size:16px; margin:0 0 4px; font-weight:600; }
.pan-cards { display:grid; grid-template-columns:repeat(auto-fill, minmax(260px, 1fr)); gap:10px; margin:12px 0 18px; }
.pan-card { display:flex; flex-direction:column; gap:4px; padding:10px 12px; border-radius:var(--dsw-radius-md, 8px); border:0.5px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1)); cursor:pointer; text-align:left; }
.pan-card:hover { background:var(--dsw-alias-interactive-bg-hover); }
.pan-card-title { font-size:13px; font-weight:600; color:var(--dsw-alias-label-primary); }
.pan-card-meta { font-size:11px; color:var(--dsw-alias-label-secondary); overflow-wrap:anywhere; }
.pan-form { display:flex; flex-direction:column; gap:8px; max-width:560px; padding:12px; border-radius:var(--dsw-radius-md, 8px); border:0.5px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1)); }
.pan-form h3 { margin:0; font-size:13px; font-weight:600; }
.pan-geo-row { display:grid; grid-template-columns:20px 1fr 1fr; gap:4px; align-items:center; font-size:11px; color:var(--dsw-alias-label-secondary); }
.pan-badge { display:inline-flex; align-items:center; gap:4px; height:18px; padding:0 6px; border-radius:999px; font-size:10px; border:0.5px solid var(--dsw-alias-border-l1); color:var(--dsw-alias-label-secondary); }
.pan-err { color:var(--dsw-alias-state-error-primary); font-size:12px; overflow-wrap:anywhere; }
.pan-chip { display:inline-flex; align-items:center; gap:4px; padding:1px 6px; border-radius:999px; font-size:10px; background:var(--dsw-alias-bg-layer-1); border:0.5px solid var(--dsw-alias-border-l1); color:var(--dsw-alias-label-secondary); }
.pan-prop-row { display:flex; align-items:flex-start; gap:6px; }
.pan-color { width:28px; height:28px; padding:0; border:0.5px solid var(--dsw-alias-border-l1); border-radius:6px; background:transparent; cursor:pointer; }
.pan-hidden { display:none; }
.pan-scope-bar { flex:none; display:flex; align-items:center; gap:4px; padding:4px 10px; border-bottom:0.5px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-layer-1); font-size:11px; color:var(--dsw-alias-label-secondary); overflow:hidden; }
.pan-scope-crumb { height:22px; padding:0 7px; border-radius:6px; border:0.5px solid transparent; background:transparent; color:var(--dsw-alias-label-secondary); font-size:11px; cursor:pointer; font-family:inherit; white-space:nowrap; max-width:200px; overflow:hidden; text-overflow:ellipsis; }
.pan-scope-crumb:hover { background:var(--dsw-alias-interactive-bg-hover); color:var(--dsw-alias-label-primary); }
.pan-scope-crumb.active { background:var(--dsw-alias-interactive-bg-hover); color:var(--dsw-alias-label-primary); border-color:var(--dsw-alias-border-l1); font-weight:600; }
.pan-scope-sep { opacity:0.5; flex:none; }
    .pan-context-menu { position:absolute; z-index:20; min-width:190px; max-width:300px; padding:5px; border-radius:8px; background:var(--dsw-alias-bg-layer-1); border:0.5px solid var(--dsw-alias-border-l2); box-shadow:0 8px 28px rgba(0,0,0,0.38); display:flex; flex-direction:column; gap:2px; }
    .pan-context-menu .pan-ctx-title { padding:3px 7px 5px; font-size:11px; color:var(--dsw-alias-label-secondary); border-bottom:0.5px solid var(--dsw-alias-border-l1); margin-bottom:2px; overflow-wrap:anywhere; }
    .pan-context-menu .pan-ctx-item { display:flex; align-items:center; gap:6px; width:100%; padding:5px 8px; border:0; border-radius:5px; background:transparent; color:var(--dsw-alias-label-primary); font-size:12px; font-family:inherit; text-align:left; cursor:pointer; }
    .pan-context-menu .pan-ctx-item:hover { background:var(--dsw-alias-interactive-bg-hover); }
    .pan-context-menu .pan-ctx-item.danger { color:#ef5350; }
    .pan-view-badge { position:absolute; top:10px; left:50%; transform:translateX(-50%); z-index:6; padding:4px 10px; border-radius:12px; background:rgba(10,12,16,0.8); color:#ffd166; font-size:11px; border:0.5px solid rgba(255,209,102,0.45); pointer-events:none; }
    .pan-timeline-items { display:flex; flex-direction:column; gap:3px; max-height:150px; overflow:auto; padding:4px 10px 7px; border-top:0.5px solid var(--dsw-alias-border-l1); }
    .pan-timeline-item { display:flex; align-items:center; gap:5px; font-size:11px; min-height:25px; }
    .pan-timeline-item .pan-timeline-item-title { border:0; background:transparent; color:var(--dsw-alias-label-primary); font-size:11px; font-family:inherit; cursor:pointer; max-width:150px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; text-align:left; padding:0; flex:none; }
    .pan-timeline-item .pan-timeline-item-title:hover { text-decoration:underline; }
    .pan-timeline-item input { height:22px; font-size:11px; }
    .pan-tl-picker { margin:4px 8px 0; border:0.5px solid var(--dsw-alias-border-l1); border-radius:6px; padding:5px 6px; display:flex; flex-direction:column; gap:4px; }
.pan-tl-picker-head { display:flex; align-items:center; gap:4px; flex-wrap:wrap; }
.pan-tl-picker-list { display:flex; flex-direction:column; gap:2px; max-height:130px; overflow:auto; }
.pan-tl-picker-row { display:flex; align-items:center; gap:4px; min-height:24px; font-size:11px; }
.pan-tl-picker-title { flex:1 1 auto; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.pan-link-picker { display:flex; flex-direction:column; gap:4px; }
    .pan-link-picker-list { display:flex; flex-direction:column; gap:2px; max-height:150px; overflow:auto; border:0.5px solid var(--dsw-alias-border-l1); border-radius:6px; padding:3px; }
    .pan-link-picker-opt { display:flex; align-items:center; gap:5px; width:100%; padding:4px 6px; border:0; border-radius:4px; background:transparent; color:var(--dsw-alias-label-primary); font-size:11px; font-family:inherit; text-align:left; cursor:pointer; }
    .pan-link-picker-opt:hover, .pan-link-picker-opt.active { background:var(--dsw-alias-interactive-bg-hover); }
    .pan-code { font-family:ui-monospace,Consolas,monospace; font-size:10px; padding:0 4px; border-radius:3px; background:var(--dsw-alias-bg-layer-2); color:var(--dsw-alias-label-secondary); flex:none; }
    .pan-ref-list { display:flex; flex-direction:column; gap:4px; margin-bottom:6px; }
    .pan-ref-row { display:flex; align-items:center; gap:5px; flex-wrap:wrap; }
    .pan-image-preset { display:flex; flex-direction:column; gap:10px; padding:12px; width:100%; height:100%; overflow:auto; box-sizing:border-box; background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-primary); font-size:12px; }
    .pan-image-preset img { max-width:100%; max-height:220px; object-fit:contain; border-radius:6px; border:0.5px solid var(--dsw-alias-border-l1); background:#0b0d10; align-self:flex-start; }
    .pan-graph-main { flex:1 1 auto; min-height:0; display:flex; }
.pan-graph-canvas { flex:1 1 auto; min-width:0; position:relative; overflow:hidden; background:#0b0d10; }
.pan-graph-canvas canvas { position:absolute; inset:0; width:100%; height:100%; display:block; touch-action:none; }
.pan-graph-side { flex:none; width:320px; min-height:0; overflow-y:auto; padding:10px; box-sizing:border-box; border-left:0.5px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1)); display:flex; flex-direction:column; gap:8px; }
.pan-graph-list { display:flex; flex-direction:column; gap:3px; }
.pan-graph-link-row { display:flex; align-items:center; gap:6px; width:100%; padding:4px 6px; border-radius:var(--dsw-radius-sm, 8px); border:0.5px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-layer-1); cursor:pointer; font-size:12px; color:var(--dsw-alias-label-primary); text-align:left; font-family:inherit; }
.pan-graph-link-row:hover { background:var(--dsw-alias-interactive-bg-hover); }
.pan-graph-empty { position:absolute; left:50%; top:42%; transform:translate(-50%,-50%); max-width:440px; text-align:center; color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; background:rgba(10,12,16,0.72); padding:10px 14px; border-radius:8px; pointer-events:none; }
.pan-graph-hint-bottom { position:absolute; left:12px; bottom:10px; right:96px; font-size:11px; color:#cfd6de; background:rgba(10,12,16,0.65); padding:4px 8px; border-radius:6px; pointer-events:none; line-height:16px; }
@media (max-width: 1080px) {
  .pan-left { width:170px; }
  .pan-right { width:250px; }
}
`

    // ───────────────────────── small components ─────────────────────────

    function PanelIcon() {
      return h('svg', { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
        h('rect', { x: 3, y: 4, width: 18, height: 16, rx: 3, stroke: 'currentColor', strokeWidth: 1.6 }),
        h('path', { d: 'M3 9.5h18', stroke: 'currentColor', strokeWidth: 1.6 }),
        h('circle', { cx: 8, cy: 14.5, r: 1.7, fill: 'currentColor' }),
        h('path', { d: 'M12.5 13.2l3.5-2.4 2.8 3.4-2.2 2.3-3.4-1.2z', stroke: 'currentColor', strokeWidth: 1.5, strokeLinejoin: 'round' }),
      )
    }

    function GraphIcon() {
      return h('svg', { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
        h('path', { d: 'M7 7l10 4M7 17l10-4M7 7v10', stroke: 'currentColor', strokeWidth: 1.4 }),
        h('circle', { cx: 6, cy: 6, r: 2.6, stroke: 'currentColor', strokeWidth: 1.6 }),
        h('circle', { cx: 18, cy: 10.5, r: 2.6, stroke: 'currentColor', strokeWidth: 1.6 }),
        h('circle', { cx: 6, cy: 18, r: 2.6, stroke: 'currentColor', strokeWidth: 1.6 }),
      )
    }

    function Field({ label, children }) {
      return h('label', { className: 'pan-field' },
        h('span', null, label),
        children,
      )
    }

    function NumInput({ value, onChange, step, disabled, onFocus, placeholder, style }) {
      const [text, setText] = React.useState(() => (Number.isFinite(Number(value)) ? String(value) : ''))
      const focusedRef = React.useRef(false)
      React.useEffect(() => {
        if (!focusedRef.current) setText(Number.isFinite(Number(value)) ? String(value) : '')
      }, [value])
      return h('input', {
        className: 'pan-input', type: 'text', inputMode: 'decimal', value: text, step: step ?? 1,
        disabled: disabled === true, placeholder, style,
        onFocus: (e) => { focusedRef.current = true; onFocus?.(e) },
        onChange: (e) => {
          const raw = e.target.value
          setText(raw)
          const n = Number.parseFloat(raw)
          if (raw.trim() !== '' && Number.isFinite(n)) onChange(round2(n))
        },
        onBlur: () => {
          focusedRef.current = false
          const n = Number.parseFloat(text)
          if (text.trim() === '' || !Number.isFinite(n)) {
            setText(Number.isFinite(Number(value)) ? String(value) : '0')
          } else {
            const r = round2(n)
            setText(String(r))
            if (r !== Number(value)) onChange(r)
          }
        },
      })
    }

    // ───────────────────────── page ─────────────────────────

    function createPage({ t }) {
      function Page() {
        // projects
        const [projects, setProjects] = useState(null)
        const [rootDir, setRootDir] = useState('')
        const [loadingProjects, setLoadingProjects] = useState(false)
        const [loadError, setLoadError] = useState('')
        // current board
        const [project, setProject] = useState('')
        const [board, setBoard] = useState(null)
        const [ext, setExt] = useState(null)
        const [extensions, setExtensions] = useState([])
        const [selectedId, setSelectedIdRaw] = useState('')
        const [tool, setTool] = useState('select')
        const [activeCategory, setActiveCategory] = useState('')
        const [view, setView] = useState({ scale: 1, tx: 0, ty: 0 })
        const [draft, setDraft] = useState(null)
        const [search, setSearch] = useState('')
        const [filterCategory, setFilterCategory] = useState('')
        const [gridSnap, setGridSnap] = useState(false)
        const [showGrid, setShowGrid] = useState(true)
        const [status, setStatus] = useState({ kind: 'idle', text: '' })
        const [toast, setToast] = useState('')
        const [busy, setBusy] = useState(false)
        const [newOpen, setNewOpen] = useState(false)
        const [newForm, setNewForm] = useState({ id: '', title: '', description: '', extension: 'generic', width: 1280, height: 720, bgName: '' })
        const [newBgFile, setNewBgFile] = useState(null)
        const [newLayerName, setNewLayerName] = useState('')
        const [spaceDown, setSpaceDown] = useState(false)
        const [bgState, setBgState] = useState({ src: '', img: null, loading: false, failed: false })
        const [bgNonce, setBgNonce] = useState(0)
        const [canvasSize, setCanvasSize] = useState({ w: 800, h: 600 })
        const [inspectorTick, setInspectorTick] = useState(0)
        const [tagDraft, setTagDraft] = useState({ id: '', text: '' })
        const [conflict, setConflict] = useState(null)
        const [settingsOpen, setSettingsOpen] = useState(false)
        const [timelineId, setTimelineId] = useState('')
        const [timelineCollapsed, setTimelineCollapsed] = useState(false)
        const [timelinePickPath, setTimelinePickPath] = useState([])
        const [timelinePickQuery, setTimelinePickQuery] = useState('')
        const [timelineExternalMode, setTimelineExternalMode] = useState(false)
        const [viewOnly, setViewOnly] = useState(false)
        const [contextMenu, setContextMenu] = useState(null)
        const [linkPick, setLinkPick] = useState(null)
        const [linkTargetQuery, setLinkTargetQuery] = useState('')
        const [refTarget, setRefTarget] = useState('')
        const [refNote, setRefNote] = useState('')
        const [selectedLinkId, setSelectedLinkIdRaw] = useState('')
        const [linkSourceId, setLinkSourceId] = useState('')
        const [linkTargetId, setLinkTargetId] = useState('')
        const [linkDir, setLinkDir] = useState('out')
        const [scopeId, setScopeId] = useState('')

        // selecting an annotation clears link selection and vice versa;
        // only annotations directly in the current scope can be selected/edited/deleted
        const setSelectedId = useCallback((id) => {
          if (id !== '') {
            const cur = R.current.board
            const scope = R.current.scopeId || ''
            const ann = cur?.annotations?.find(a => a.id === id)
            if (!ann || (ann.parentId || '') !== scope) return
            setSelectedLinkIdRaw('')
          }
          setSelectedIdRaw(id)
        }, [])
        const setSelectedLinkId = useCallback((id) => {
          setSelectedLinkIdRaw(id)
          if (id !== '') setSelectedIdRaw('')
        }, [])

        // per-annotation link-target form: reset the helper inputs whenever the selected annotation changes
        useEffect(() => {
          setLinkTargetId('')
          setLinkTargetQuery('')
          setLinkDir('out')
        }, [selectedId])

        const pageRef = useRef(null)
        const wrapRef = useRef(null)
        const canvasRef = useRef(null)
        const fileInputRef = useRef(null)
        const coordRef = useRef(null)
        const newBgInputRef = useRef(null)
        const bundleInputRef = useRef(null)
        const R = useRef({})
        const undoRef = useRef([])
        const redoRef = useRef([])
        const saveTimerRef = useRef(null)
        const savingRef = useRef(false)
        const pendingSaveRef = useRef(null)
        const toastTimerRef = useRef(null)
        const bgRef = useRef({ src: '', img: null })
        const dragRef = useRef(null)
        const timelineBodyRef = useRef(null)
        const timelineDragRef = useRef(null)
        const clipboardRef = useRef(null)
        const cursorPosRef = useRef(null)
        const hTrackRef = useRef(null)
        const vTrackRef = useRef(null)
        const scrollDragRef = useRef(null)
        const keyRef = useRef({ space: false })

        const setDraftBoth = useCallback((next) => {
          R.current.draft = next
          setDraft(next)
        }, [])

        const toastNow = useCallback((msg) => {
          setToast(msg)
          if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
          toastTimerRef.current = setTimeout(() => setToast(''), 3200)
        }, [])

        // enter/leave a sub-region scope ('' = top-level map)
        const enterScope = useCallback((nextId) => {
          const target = typeof nextId === 'string' ? nextId : ''
          R.current.draft = null
          setDraft(null)
          setSelectedId('')
          setSelectedLinkId('')
          setLinkSourceId('')
          setScopeId(target)
        }, [setSelectedId, setSelectedLinkId])

        // jump to an annotation even if it lives in another scope: switch to its parent's scope and select it
        const revealAnnotation = useCallback((id) => {
          const b = R.current.board
          if (!b) return
          const ann = b.annotations.find(a => a.id === id)
          if (!ann) return
          const targetScope = ann.parentId || ''
          if (targetScope !== (R.current.scopeId || '')) {
            R.current.draft = null
            setDraft(null)
            setLinkSourceId('')
            setSelectedLinkIdRaw('')
            setScopeId(targetScope)
            setSelectedIdRaw(id)
          } else {
            setSelectedId(id)
          }
        }, [setSelectedId])

        const extCats = ext?.categories ?? []
        const catById = useCallback((id) => extCats.find(c => c.id === id) ?? null, [extCats])

        const pushUndoPoint = useCallback(() => {
          const cur = R.current.board
          if (!cur) return
          undoRef.current.push(clone(cur))
          if (undoRef.current.length > 60) undoRef.current.shift()
          redoRef.current = []
        }, [])

        const isLayerLocked = useCallback((layerId) => {
          const b = R.current.board
          return (b?.layers ?? []).some(l => l.id === layerId && l.locked)
        }, [])

        // keep latest state in a ref for imperative canvas code
        R.current = {
          board, ext, extCats, project, selectedId, tool, activeCategory, view, draft,
          search, filterCategory, gridSnap, showGrid, bgState, canvasSize, spaceDown, busy,
          selectedLinkId, linkSourceId, scopeId, viewOnly, linkPick, contextMenu, timelineId,
        }

        // ── loading ──
        const loadProjects = useCallback(async () => {
          setLoadingProjects(true)
          setLoadError('')
          try {
            const data = await getJson('projects')
            setProjects(Array.isArray(data.projects) ? data.projects : [])
            if (typeof data.rootDir === 'string') setRootDir(data.rootDir)
            try {
              const extData = await getJson('extensions')
              if (Array.isArray(extData.extensions)) setExtensions(extData.extensions)
            } catch { /* extension list is optional here */ }
            setLoadingProjects(false)
            return data
          } catch (error) {
            setLoadError(error instanceof Error ? error.message : String(error))
            setLoadingProjects(false)
            return null
          }
        }, [])

        const fitView = useCallback((b, size) => {
          if (!b || !size) return { scale: 1, tx: 0, ty: 0 }
          const cw = Math.max(50, size.w)
          const ch = Math.max(50, size.h)
          const bw = Math.max(1, b.canvas.width)
          const bh = Math.max(1, b.canvas.height)
          const scale = Math.min((cw - 28) / bw, (ch - 28) / bh)
          const s = clampNum(scale, 0.02, 8)
          return { scale: s, tx: (cw - bw * s) / 2, ty: (ch - bh * s) / 2 }
        }, [])

        const applyBoardPayload = useCallback((data) => {
          const b = data.board
          setBoard(b)
          setExt(data.extension ?? null)
          setExtensions(Array.isArray(data.extensions) ? data.extensions : [])
          setProject(data.project ?? b.id)
          setSelectedId('')
          setDraft(null)
          setTool('select')
          setSearch('')
          setFilterCategory('')
          setTagDraft({ id: '', text: '' })
          setConflict(null)
          setSettingsOpen(false)
          setTimelineId('')
          setTimelineCollapsed(false)
          setSelectedLinkIdRaw('')
          setLinkSourceId('')
          setLinkTargetId('')
          setLinkDir('out')
          setScopeId('')
          setTimelineId('')
          setTimelinePickPath([])
          setTimelinePickQuery('')
          setTimelineExternalMode(false)
          setViewOnly(false)
          setContextMenu(null)
          setLinkPick(null)
          setLinkTargetQuery('')
          setRefTarget('')
          setRefNote('')
          const cats = data.extension?.categories ?? []
          setActiveCategory(cats.length > 0 ? cats[0].id : '')
          undoRef.current = []
          redoRef.current = []
          setStatus({ kind: 'idle', text: '' })
          const size = { w: wrapRef.current?.clientWidth ?? 900, h: wrapRef.current?.clientHeight ?? 600 }
          setView(fitView(b, size))
          try { localStorage.setItem('plane-annot:last', b.id) } catch { /* ignore */ }
        }, [fitView])

        const openProject = useCallback(async (id) => {
          // flush any pending autosave of the current board before switching projects
          if (saveTimerRef.current) {
            clearTimeout(saveTimerRef.current)
            saveTimerRef.current = null
            await saveNowRef.current?.(R.current.board, R.current.project)
          }
          setBusy(true)
          setLoadError('')
          try {
            const data = await getJson(`board?project=${encodeURIComponent(id)}`)
            applyBoardPayload(data)
            setBusy(false)
          } catch (error) {
            const msg = error instanceof Error ? error.message : String(error)
            setLoadError(msg)
            toastNow(t('loadFailed', { message: msg }))
            setBusy(false)
          }
        }, [applyBoardPayload, toastNow, t])

        const refreshBoard = useCallback(async () => {
          if (project === '') return
          setBusy(true)
          try {
            const data = await getJson(`board?project=${encodeURIComponent(project)}`)
            applyBoardPayload(data)
            setBgNonce(v => v + 1)
            toastNow(t('toastRefreshed'))
          } catch (error) {
            const msg = error instanceof Error ? error.message : String(error)
            setLoadError(msg)
            toastNow(t('loadFailed', { message: msg }))
          }
          setBusy(false)
        }, [project, applyBoardPayload, toastNow, t])

        useEffect(() => {
          let alive = true
          ;(async () => {
            const data = await loadProjects()
            if (!alive || data === null) return
            let last = ''
            try { last = localStorage.getItem('plane-annot:last') ?? '' } catch { /* ignore */ }
            if (last !== '' && (data.projects ?? []).some(p => p.id === last)) {
              void openProject(last)
            }
          })()
          return () => { alive = false }
          // eslint-disable-next-line react-hooks/exhaustive-deps
        }, [])

        // ── background image loading ──
        useEffect(() => {
          const bg = board?.canvas?.background
          const src = bg?.type === 'image' && bg.src ? bg.src : ''
          if (src === '') {
            bgRef.current = { src: '', img: null }
            setBgState({ src: '', img: null, loading: false, failed: false })
            return undefined
          }
          const fullSrc = `${ROUTE}/file?project=${encodeURIComponent(project)}&path=${encodeURIComponent(src)}&v=${Date.now()}`
          setBgState(prev => ({ ...prev, src, loading: true, failed: false }))
          const img = new Image()
          img.onload = () => {
            bgRef.current = { src, img }
            setBgState({ src, img, loading: false, failed: false })
          }
          img.onerror = () => {
            setBgState({ src, img: null, loading: false, failed: true })
          }
          img.src = fullSrc
          return undefined
        }, [project, board?.canvas?.background?.src, board?.canvas?.background?.type, bgNonce])

        // ── canvas resize observer ──
        useEffect(() => {
          const el = wrapRef.current
          if (!el) return undefined
          const measure = () => setCanvasSize({ w: Math.max(50, el.clientWidth), h: Math.max(50, el.clientHeight) })
          measure()
          if (typeof ResizeObserver !== 'undefined') {
            const ro = new ResizeObserver(measure)
            ro.observe(el)
            return () => ro.disconnect()
          }
          window.addEventListener('resize', measure)
          return () => window.removeEventListener('resize', measure)
        }, [board === null])

        // fit the view once the editor canvas has been laid out for a newly opened board / sub-region scope
        useEffect(() => {
          if (board === null) return undefined
          const b = board
          const timer = setTimeout(() => {
            const el = wrapRef.current
            const size = el ? { w: el.clientWidth, h: el.clientHeight } : R.current.canvasSize
            if (!(size.w > 60 && size.h > 60)) return
            if (scopeId !== '') {
              const parent = b.annotations.find(a => a.id === scopeId)
              if (parent) { setView(fitBoundsToView(shapeBounds(parent.shape), size, 42)); return }
            }
            setView(fitView(b, size))
          }, 40)
          return () => clearTimeout(timer)
          // eslint-disable-next-line react-hooks/exhaustive-deps
        }, [board?.id, scopeId])

        // drop a stale scope when its parent annotation no longer exists (e.g. after undo/delete)
        useEffect(() => {
          if (scopeId !== '' && board && !board.annotations.some(a => a.id === scopeId)) {
            setScopeId('')
            setSelectedId('')
          }
        }, [board, scopeId, setSelectedId])

        // ── saving ──
        const saveNow = useCallback(async (boardToSave, projectOverride) => {
          const b = boardToSave ?? R.current.board
          const p = projectOverride ?? R.current.project
          if (!b || p === '') return false
          if (savingRef.current) {
            pendingSaveRef.current = { board: b, project: p }
            return false
          }
          savingRef.current = true
          setStatus({ kind: 'saving', text: t('saving') })
          try {
            const revBoard = (R.current.board && R.current.board.id === p) ? R.current.board : b
            const data = await postJson('board/save', { project: p, board: b, baseRevision: revBoard.meta?.revision ?? 0 })
            savingRef.current = false
            const latest = R.current.board
            if (latest && latest.id === p) {
              const updated = {
                ...latest,
                meta: {
                  ...(latest.meta ?? {}),
                  revision: typeof data.revision === 'number' ? data.revision : (latest.meta?.revision ?? 0),
                  updatedAt: data.savedAt ?? latest.meta?.updatedAt ?? nowIso(),
                },
              }
              R.current.board = updated
              setBoard(updated)
            }
            const pending = pendingSaveRef.current
            pendingSaveRef.current = null
            if (pending !== null && pending.project === p && pending.board !== b) {
              void saveNow(pending.board, pending.project)
            } else if (R.current.project === p) {
              setConflict(null)
              setStatus({ kind: 'saved', text: t('saved') })
            }
            return true
          } catch (error) {
            savingRef.current = false
            pendingSaveRef.current = null
            if (error?.code === 'conflict') {
              setConflict({ message: error instanceof Error ? error.message : String(error) })
              setStatus({ kind: 'error', text: t('conflictMsg') })
              return false
            }
            setStatus({ kind: 'error', text: error?.code === 'invalid' ? t('saveInvalid', { message: error instanceof Error ? error.message : String(error) }) : t('saveFailed', { message: error instanceof Error ? error.message : String(error) }) })
            if (error?.code !== 'invalid') {
              if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
              saveTimerRef.current = setTimeout(() => {
                saveTimerRef.current = null
                if (R.current.project === p) void saveNow(R.current.board, p)
              }, 2500)
            }
            return false
          }
        }, [t])

        const scheduleSave = useCallback((nextBoard) => {
          if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
          const proj = R.current.project
          setStatus({ kind: 'dirty', text: t('dirty') })
          saveTimerRef.current = setTimeout(() => {
            saveTimerRef.current = null
            void saveNow(nextBoard, proj)
          }, 900)
        }, [saveNow, t])

        const saveNowRef = useRef(null)
        saveNowRef.current = saveNow

        const flushSave = useCallback(async () => {
          if (saveTimerRef.current) {
            clearTimeout(saveTimerRef.current)
            saveTimerRef.current = null
          }
          if (R.current.board && R.current.project !== '') {
            await saveNowRef.current?.(R.current.board, R.current.project)
          }
        }, [])

        useEffect(() => {
          const onPageHide = () => {
            if (saveTimerRef.current) {
              clearTimeout(saveTimerRef.current)
              saveTimerRef.current = null
              void saveNowRef.current?.(R.current.board, R.current.project)
            }
          }
          window.addEventListener('pagehide', onPageHide)
          return () => {
            window.removeEventListener('pagehide', onPageHide)
            if (saveTimerRef.current) {
              clearTimeout(saveTimerRef.current)
              saveTimerRef.current = null
              void saveNowRef.current?.(R.current.board, R.current.project)
            }
            if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
          }
        }, [])

        // ── board mutation (undo/redo + autosave) ──
        const commitBoard = useCallback((mutator, { save = true, undoable = true } = {}) => {
          const cur = R.current.board
          if (!cur) return null
          if (undoable) {
            undoRef.current.push(clone(cur))
            if (undoRef.current.length > 60) undoRef.current.shift()
            redoRef.current = []
          }
          const next = clone(cur)
          mutator(next)
          next.meta = { ...(next.meta ?? {}), updatedAt: nowIso() }
          R.current.board = next
          setBoard(next)
          if (save) scheduleSave(next)
          return next
        }, [scheduleSave])

        const undo = useCallback(() => {
          if (undoRef.current.length === 0) return
          const cur = R.current.board
          if (!cur) return
          redoRef.current.push(clone(cur))
          const prev = undoRef.current.pop()
          R.current.board = prev
          setBoard(prev)
          const keepScopeId = (R.current.scopeId === '' || prev.annotations.some(a => a.id === R.current.scopeId)) ? (R.current.scopeId || '') : ''
          const keepAnn = prev.annotations.some(a => a.id === R.current.selectedId && (a.parentId || '') === keepScopeId)
          const keepLink = (prev.links ?? []).some(l => l.id === R.current.selectedLinkId)
          setSelectedIdRaw(keepAnn ? R.current.selectedId : '')
          setSelectedLinkIdRaw(keepLink ? R.current.selectedLinkId : '')
          setScopeId(keepScopeId)
          scheduleSave(prev)
        }, [scheduleSave])

        const redo = useCallback(() => {
          if (redoRef.current.length === 0) return
          const cur = R.current.board
          if (!cur) return
          undoRef.current.push(clone(cur))
          const next = redoRef.current.pop()
          R.current.board = next
          setBoard(next)
          const keepScopeId = (R.current.scopeId === '' || next.annotations.some(a => a.id === R.current.scopeId)) ? (R.current.scopeId || '') : ''
          const keepAnn = next.annotations.some(a => a.id === R.current.selectedId && (a.parentId || '') === keepScopeId)
          const keepLink = (next.links ?? []).some(l => l.id === R.current.selectedLinkId)
          setSelectedIdRaw(keepAnn ? R.current.selectedId : '')
          setSelectedLinkIdRaw(keepLink ? R.current.selectedLinkId : '')
          setScopeId(keepScopeId)
          scheduleSave(next)
        }, [scheduleSave])

        // ── timeline helpers (独立时间轴：显式引用 + 说明；自动排布 + 条形拖动) ──
        const autoScheduleTimeline = useCallback((view) => {
          if (!view) return
          commitBoard((b) => {
            const t = (b.timelines ?? []).find(x => x.id === view.id)
            if (!t) return
            const items = [...(t.items ?? [])].sort((a, bb) => (Number(a.start) || 0) - (Number(bb.start) || 0))
            let cursor = 0
            t.items = items.map(it => {
              const dur = Number(it.duration) > 0 ? Number(it.duration) : 3
              const out = { ...it, start: round2(cursor), duration: round2(dur) }
              cursor += dur
              return out
            })
            t.updatedAt = nowIso()
          }, { undoable: true })
          toastNow(t('timelineAutoDone'))
        }, [commitBoard, toastNow, t])

        const createTimeline = useCallback((annId = '') => {
          const b = R.current.board
          if (!b) return ''
          const tl = {
            id: makeTimelineIdClient(b),
            title: `时间轴 ${(b.timelines?.length ?? 0) + 1}`,
            description: '', color: '#ffd166', items: [],
            author: 'manual', createdAt: nowIso(), updatedAt: nowIso(),
          }
          if (annId) tl.items.push({ id: makeTimelineItemIdClient(tl), annotationId: annId, start: 0, duration: 3, note: '' })
          commitBoard((bb) => {
            bb.timelines = Array.isArray(bb.timelines) ? bb.timelines : []
            bb.timelines.push(tl)
          }, { undoable: true })
          setTimelineId(tl.id)
          setTimelineCollapsed(false)
          setTimelinePickPath([])
          setTimelinePickQuery('')
          setTimelineExternalMode(false)
          toastNow(t('timelineCreated'))
          return tl.id
        }, [commitBoard, toastNow, t])

        const addToTimeline = useCallback((tlId, annId, external = false) => {
          const b = R.current.board
          const tl = (b?.timelines ?? []).find(x => x.id === tlId)
          if (!tl || !b?.annotations?.some(a => a.id === annId)) return false
          if (tl.regionId === annId) { toastNow(t('timelineRegionSelf')); return false }
          if ((tl.items ?? []).some(it => it.annotationId === annId)) {
            setTimelineId(tlId)
            setTimelineCollapsed(false)
            return false
          }
          // linked region: internal descendants default; non-internal requires explicit external reference
          let isExternal = false
          if (tl.regionId) {
            const h = timelineHierarchyClient(b, tl.regionId)
            const internal = h.ok && h.internalIds.has(annId)
            if (!internal && external !== true) {
              toastNow(t('timelineExternalRequired'))
              return false
            }
            isExternal = !internal
          }
          const endSec = (tl.items ?? []).reduce((m, it) => Math.max(m, Number(it.start) + Number(it.duration)), 0)
          const item = { id: makeTimelineItemIdClient(tl), annotationId: annId, start: round2(endSec), duration: 3, note: '', ...(isExternal ? { external: true } : {}) }
          commitBoard((bb) => {
            const tt = (bb.timelines ?? []).find(x => x.id === tlId)
            if (!tt) return
            tt.items = Array.isArray(tt.items) ? tt.items : []
            tt.items.push(item)
            tt.updatedAt = nowIso()
          }, { undoable: true })
          setTimelineId(tlId)
          setTimelineCollapsed(false)
          toastNow(isExternal ? t('timelineExternalAdded') : t('timelineAdded'))
          return true
        }, [commitBoard, toastNow, t])

        const removeFromTimeline = useCallback((tlId, itemId) => {
          commitBoard((bb) => {
            const tt = (bb.timelines ?? []).find(x => x.id === tlId)
            if (!tt) return
            tt.items = (tt.items ?? []).filter(it => it.id !== itemId)
            tt.updatedAt = nowIso()
          }, { undoable: true })
          toastNow(t('timelineRemoved'))
        }, [commitBoard, toastNow, t])

        const updateTimelineItemField = useCallback((tlId, itemId, patch, opts = {}) => {
          commitBoard((bb) => {
            const tt = (bb.timelines ?? []).find(x => x.id === tlId)
            if (!tt) return
            const it = (tt.items ?? []).find(x => x.id === itemId)
            if (!it) return
            Object.assign(it, patch)
            tt.updatedAt = nowIso()
          }, { undoable: opts.undoable === true })
        }, [commitBoard])

        const updateTimelineMeta = useCallback((tlId, patch, opts = {}) => {
          commitBoard((bb) => {
            const tt = (bb.timelines ?? []).find(x => x.id === tlId)
            if (!tt) return
            const regionTouched = Object.prototype.hasOwnProperty.call(patch, 'regionId')
            Object.assign(tt, patch)
            if (patch.regionId === '') delete tt.regionId
            if (regionTouched) {
              // region changed: auto classify existing items internal vs external under the new region
              const rid = typeof tt.regionId === 'string' ? tt.regionId : ''
              const h = rid !== '' ? timelineHierarchyClient(bb, rid) : null
              tt.items = (Array.isArray(tt.items) ? tt.items : []).map(it => {
                const c = { ...it }
                if (rid !== '' && it.annotationId !== rid && h && h.ok && !h.internalIds.has(it.annotationId)) c.external = true
                else delete c.external
                return c
              })
            }
            tt.updatedAt = nowIso()
          }, { undoable: opts.undoable === true })
        }, [commitBoard])

        const deleteTimeline = useCallback((tlId) => {
          if (typeof window !== 'undefined' && typeof window.confirm === 'function' && !window.confirm(t('timelineDeleteConfirm'))) return
          commitBoard((bb) => {
            bb.timelines = (bb.timelines ?? []).filter(x => x.id !== tlId)
          }, { undoable: true })
          setTimelineId('')
          setTimelinePickPath([])
          setTimelinePickQuery('')
          setTimelineExternalMode(false)
          toastNow(t('timelineDeleted'))
        }, [commitBoard, toastNow, t])

        const startTimelineDrag = useCallback((e, view, span, itemId, mode) => {
          const body = timelineBodyRef.current
          if (!body || !view) return
          e.preventDefault()
          e.stopPropagation()
          try { e.currentTarget?.setPointerCapture?.(e.pointerId) } catch { /* capture is best-effort */ }
          const rect = body.getBoundingClientRect()
          const tl = (R.current.board?.timelines ?? []).find(x => x.id === view.id)
          const item = (tl?.items ?? []).find(it => it.id === itemId || it.annotationId === itemId)
          if (!item) return
          setSelectedId(item.annotationId)
          timelineDragRef.current = {
            timelineId: view.id, itemId: item.id, annotationId: item.annotationId, mode, rect, span, startX: e.clientX,
            origStart: Number(item.start) || 0,
            origDur: Number(item.duration) || 3,
            origBoard: clone(R.current.board),
            moved: false,
          }
        }, [setSelectedId])

        // ── canvas scrollbars (drag thumb/track to pan the view when zoomed in) ──
        const beginScrollDrag = useCallback((e, axis) => {
          const track = axis === 'x' ? hTrackRef.current : vTrackRef.current
          if (!track) return
          e.preventDefault()
          e.stopPropagation()
          const st = R.current
          if (!st.board) return
          const rect = track.getBoundingClientRect()
          const canvas = canvasRef.current
          const vw = Math.max(1, canvas?.clientWidth ?? st.canvasSize.w)
          const vh = Math.max(1, canvas?.clientHeight ?? st.canvasSize.h)
          const contentW = Math.max(1, st.board.canvas.width * st.view.scale)
          const contentH = Math.max(1, st.board.canvas.height * st.view.scale)
          const viewport = axis === 'x' ? vw : vh
          const content = axis === 'x' ? contentW : contentH
          const overflow = content - viewport
          if (overflow <= 1) return
          const trackLen = axis === 'x' ? rect.width : rect.height
          const thumbLen = Math.max(0.06, viewport / content) * trackLen
          const rangePx = Math.max(1, trackLen - thumbLen)
          let ratio = axis === 'x' ? clampNum(-st.view.tx / overflow, 0, 1) : clampNum(-st.view.ty / overflow, 0, 1)
          if (e.target === track) {
            const pos = axis === 'x' ? (e.clientX - rect.left) : (e.clientY - rect.top)
            ratio = clampNum((pos - thumbLen / 2) / rangePx, 0, 1)
            const jump = { ...st.view, [axis === 'x' ? 'tx' : 'ty']: -ratio * overflow }
            R.current.view = jump
            setView(jump)
          }
          scrollDragRef.current = {
            axis, rect, startRatio: ratio,
            startClient: axis === 'x' ? e.clientX : e.clientY,
          }
        }, [])

        // window listeners for the scroll thumb drag (viewport/scale re-read live so zoom/resize mid-drag stays correct)
        useEffect(() => {
          const onMove = (e) => {
            const d = scrollDragRef.current
            if (!d) return
            if (e.pointerType === 'mouse' && e.buttons === 0) { scrollDragRef.current = null; return }
            const st = R.current
            if (!st.board) return
            const canvas = canvasRef.current
            const vw = Math.max(1, canvas?.clientWidth ?? st.canvasSize.w)
            const vh = Math.max(1, canvas?.clientHeight ?? st.canvasSize.h)
            const contentW = Math.max(1, st.board.canvas.width * st.view.scale)
            const contentH = Math.max(1, st.board.canvas.height * st.view.scale)
            const viewport = d.axis === 'x' ? vw : vh
            const content = d.axis === 'x' ? contentW : contentH
            const overflow = content - viewport
            if (overflow <= 1) return
            const trackLen = d.axis === 'x' ? d.rect.width : d.rect.height
            const thumbLen = Math.max(0.06, viewport / content) * trackLen
            const rangePx = Math.max(1, trackLen - thumbLen)
            const client = d.axis === 'x' ? e.clientX : e.clientY
            const ratio = clampNum(d.startRatio + (client - d.startClient) / rangePx, 0, 1)
            const v = st.view
            const next = d.axis === 'x' ? { ...v, tx: -ratio * overflow } : { ...v, ty: -ratio * overflow }
            R.current.view = next
            setView(next)
          }
          const onUp = () => { scrollDragRef.current = null }
          window.addEventListener('pointermove', onMove)
          window.addEventListener('pointerup', onUp)
          window.addEventListener('pointercancel', onUp)
          return () => {
            window.removeEventListener('pointermove', onMove)
            window.removeEventListener('pointerup', onUp)
            window.removeEventListener('pointercancel', onUp)
          }
        }, [])

        // ── annotation helpers ──
        const defaultLayerId = useCallback((kind, categoryId, b) => {
          const layers = b?.layers ?? []
          const has = (id) => layers.some(l => l.id === id)
          let want = kind === 'point' ? (categoryId === 'note' ? 'notes' : 'objects') : 'routes'
          if (['rect', 'ellipse', 'polygon'].includes(kind)) want = 'regions'
          if (has(want)) return want
          return layers[0]?.id ?? 'objects'
        }, [])

        const makeAnnotation = useCallback((kind, shape, categoryId) => {
          const b = R.current.board
          if (!b) return null
          const cat = catById(categoryId) ?? extCats[0] ?? null
          const props = {}
          if (cat) for (const f of cat.fields ?? []) props[f.key] = f.default
          const count = b.annotations.length + 1
          const title = cat ? t('defaultTitle', { name: cat.name, n: count }) : `#${count}`
          const stamp = nowIso()
          const ann = {
            id: `a-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
            category: cat ? cat.id : (categoryId || 'point'),
            type: kind,
            shape,
            title,
            description: '',
            tags: [],
            color: cat ? cat.color : '#64b5f6',
            layer: defaultLayerId(kind, cat ? cat.id : '', b),
            props,
            author: 'manual',
            createdAt: stamp,
            updatedAt: stamp,
          }
          if (R.current.scopeId) ann.parentId = R.current.scopeId
          // timelines are independent: new annotations never join one automatically (reference them explicitly via timeline UI/tools)
          return ann
        }, [catById, extCats, defaultLayerId, t])

        const addAnnotation = useCallback((ann) => {
          if (!ann) return
          commitBoard((b) => { b.annotations.push(ann) })
          setSelectedId(ann.id)
          R.current.draft = null
          setDraft(null)
          setInspectorTick(x => x + 1)
        }, [commitBoard])

        const updateSelected = useCallback((mutator, { undoable = false } = {}) => {
          const id = R.current.selectedId
          if (!id) return
          const curBoard = R.current.board
          const existing = curBoard?.annotations.find(a => a.id === id)
          if (existing && isLayerLocked(existing.layer)) return
          const beforeShape = existing ? clone(existing.shape) : null
          commitBoard((b) => {
            const idx = b.annotations.findIndex(a => a.id === id)
            if (idx < 0) return
            const ann = b.annotations[idx]
            mutator(ann, b)
            ann.author = 'manual'
            ann.updatedAt = nowIso()
            // pure translation of a parent region carries its descendants along
            if (existing && beforeShape && ann.shape && (b.annotations ?? []).some(x => x.parentId === ann.id)) {
              const tr = shapeTranslationClient(beforeShape, ann.shape)
              if (tr && (Math.abs(tr.dx) > 1e-9 || Math.abs(tr.dy) > 1e-9)) translateDescendantsClient(b, ann.id, tr.dx, tr.dy)
            }
          }, { undoable })
          setInspectorTick(x => x + 1)
        }, [commitBoard, isLayerLocked])

        const deleteAnnotation = useCallback((id) => {
          if (!id) return
          const boardNow = R.current.board
          const target = boardNow?.annotations.find(a => a.id === id)
          if (target && isLayerLocked(target.layer)) return
          const dead = new Set([id, ...descendantsOf(boardNow, id)])
          const removedChildren = dead.size - 1
          const removedLink = (boardNow?.links ?? []).some(l => (dead.has(l.from) || dead.has(l.to)) && l.id === R.current.selectedLinkId)
          commitBoard((b) => {
            b.annotations = b.annotations.filter(a => !dead.has(a.id))
            b.links = (b.links ?? []).filter(l => !dead.has(l.from) && !dead.has(l.to))
            for (const t of (b.timelines ?? [])) {
              t.items = (t.items ?? []).filter(it => !dead.has(it.annotationId))
              if (t.regionId && dead.has(t.regionId)) delete t.regionId
            }
          })
          if (dead.has(R.current.selectedId)) setSelectedId('')
          if (removedLink) setSelectedLinkId('')
          if (dead.has(R.current.linkSourceId)) setLinkSourceId('')
          if (dead.has(R.current.scopeId)) setScopeId('')
          setInspectorTick(x => x + 1)
          toastNow(removedChildren > 0 ? t('toastDeletedWithKids', { n: removedChildren }) : t('toastDeleted'))
        }, [commitBoard, isLayerLocked, setSelectedId, setSelectedLinkId, toastNow, t])

        const duplicateSelected = useCallback(() => {
          const id = R.current.selectedId
          const b = R.current.board
          if (!id || !b) return
          const src = b.annotations.find(a => a.id === id)
          if (!src) return
          const copy = clone(src)
          copy.id = `a-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
          if (copy.shape.kind === 'point') { copy.shape.x = round2(copy.shape.x + 16); copy.shape.y = round2(copy.shape.y + 16) }
          else copy.shape = moveShapeBy(copy.shape, 16, 16)
          copy.title = `${copy.title} 副本`
          copy.createdAt = nowIso()
          copy.updatedAt = nowIso()
          commitBoard((bb) => { bb.annotations.push(copy) })
          setSelectedId(copy.id)
          toastNow(t('toastDuplicated'))
        }, [commitBoard, toastNow, t])

        const duplicateSelectedExact = useCallback(() => {
          const id = R.current.selectedId
          const b = R.current.board
          if (!id || !b) return
          const src = b.annotations.find(a => a.id === id)
          if (!src) return
          const copy = clone(src)
          copy.id = `a-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
          if (copy.shape.kind === 'point') { copy.shape.x = round2(copy.shape.x + 16); copy.shape.y = round2(copy.shape.y + 16) }
          else copy.shape = moveShapeBy(copy.shape, 16, 16)
          // exact duplicate: title stays unchanged (no " 副本" suffix)
          copy.createdAt = nowIso()
          copy.updatedAt = nowIso()
          commitBoard((bb) => { bb.annotations.push(copy) })
          setSelectedId(copy.id)
          toastNow(t('toastDuplicateExact'))
        }, [commitBoard, toastNow, t])

        const copySelected = useCallback(() => {
          const id = R.current.selectedId
          const b = R.current.board
          if (!id || !b) return
          const src = b.annotations.find(a => a.id === id)
          if (!src) return
          clipboardRef.current = clone(src)
          toastNow(t('toastCopied'))
        }, [toastNow, t])

        const cutSelected = useCallback(() => {
          const id = R.current.selectedId
          const b = R.current.board
          if (!id || !b) return
          const src = b.annotations.find(a => a.id === id)
          if (!src) return
          clipboardRef.current = clone(src)
          deleteAnnotation(id)
          toastNow(t('toastCut'))
        }, [deleteAnnotation, toastNow, t])

        const pasteClipboard = useCallback(() => {
          const src = clipboardRef.current
          if (!src) { toastNow(t('toastPasteNoClipboard')); return }
          const b = R.current.board
          if (!b) return
          const cats = R.current.extCats ?? []
          if (cats.length > 0 && !cats.some(c => c.id === src.category)) {
            toastNow(t('toastPasteNoCategory', { cat: src.category }))
            return
          }
          const copy = clone(src)
          copy.id = `a-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
          if (copy.shape.kind === 'point') { copy.shape.x = round2(copy.shape.x + 24); copy.shape.y = round2(copy.shape.y + 24) }
          else copy.shape = moveShapeBy(copy.shape, 24, 24)
          // paste into the current sub-region scope (or top level)
          if (R.current.scopeId) copy.parentId = R.current.scopeId
          else delete copy.parentId
          // keep title unchanged for a true copy
          copy.createdAt = nowIso()
          copy.updatedAt = nowIso()
          if (copy.layer && !(b.layers ?? []).some(l => l.id === copy.layer && l.locked !== true)) {
            const fallback = (b.layers ?? []).find(l => l.locked !== true)
            if (fallback) copy.layer = fallback.id
          }
          commitBoard((bb) => { bb.annotations.push(copy) })
          setSelectedId(copy.id)
          toastNow(t('toastPasted'))
        }, [commitBoard, setSelectedId, toastNow, t])

        const updateLinkById = useCallback((linkId, mutator, { undoable = false } = {}) => {
          if (!linkId) return
          commitBoard((b) => {
            const l = (b.links ?? []).find(x => x.id === linkId)
            if (!l) return
            mutator(l, b)
            l.author = 'manual'
            l.updatedAt = nowIso()
          }, { undoable })
        }, [commitBoard])

        const toggleViewOnly = useCallback(() => {
          const next = !(R.current.viewOnly === true)
          if (next) {
            setSelectedId('')
            setSelectedLinkId('')
            setLinkSourceId('')
            setLinkPick(null)
            setContextMenu(null)
            R.current.draft = null
            setDraft(null)
          }
          setViewOnly(next)
          R.current.viewOnly = next
        }, [setSelectedId, setSelectedLinkId])

        const updateSelectedLink = useCallback((mutator, { undoable = false } = {}) => {
          const id = R.current.selectedLinkId
          if (!id) return
          commitBoard((b) => {
            const list = Array.isArray(b.links) ? b.links : []
            const idx = list.findIndex(l => l.id === id)
            if (idx < 0) return
            const link = list[idx]
            mutator(link, b)
            link.author = 'manual'
            link.updatedAt = nowIso()
          }, { undoable })
        }, [commitBoard])

        const swapSelectedLink = useCallback(() => {
          const id = R.current.selectedLinkId
          if (!id) return
          commitBoard((b) => {
            const l = (b.links ?? []).find(x => x.id === id)
            if (!l) return
            const from = l.from
            l.from = l.to
            l.to = from
            l.author = 'manual'
            l.updatedAt = nowIso()
          }, { undoable: true })
        }, [commitBoard])

        const deleteSelectedLink = useCallback(() => {
          const id = R.current.selectedLinkId
          if (!id || !(R.current.board?.links ?? []).some(l => l.id === id)) {
            setSelectedLinkId('')
            return
          }
          commitBoard((b) => { b.links = (b.links ?? []).filter(l => l.id !== id) }, { undoable: true })
          setSelectedLinkId('')
          toastNow(t('toastLinkDeleted'))
        }, [commitBoard, setSelectedLinkId, toastNow, t])

        // ── coordinate conversion ──
        const screenToWorld = useCallback((clientX, clientY) => {
          const canvas = canvasRef.current
          const v = R.current.view
          if (!canvas) return { x: 0, y: 0 }
          const rect = canvas.getBoundingClientRect()
          const sx = clientX - rect.left
          const sy = clientY - rect.top
          return { x: (sx - v.tx) / v.scale, y: (sy - v.ty) / v.scale }
        }, [])

        const snapPoint = useCallback((x, y, center) => {
          const g = R.current.ext?.grid
          if (!R.current.gridSnap || !g) return { x: round2(x), y: round2(y) }
          const cw = g.cellWidth || 16
          const ch = g.cellHeight || 16
          const ox = g.originX || 0
          const oy = g.originY || 0
          if (center) {
            return {
              x: round2(ox + (Math.floor((x - ox) / cw) + 0.5) * cw),
              y: round2(oy + (Math.floor((y - oy) / ch) + 0.5) * ch),
            }
          }
          return {
            x: round2(ox + Math.round((x - ox) / cw) * cw),
            y: round2(oy + Math.round((y - oy) / ch) * ch),
          }
        }, [])

        // ── canvas painting ──
        const paint = useCallback(() => {
          const canvas = canvasRef.current
          if (!canvas) return
          const wrap = wrapRef.current
          if (!wrap) return
          const dpr = Math.max(1, Math.min(2.5, window.devicePixelRatio || 1))
          const cw = Math.max(1, canvas.clientWidth)
          const chh = Math.max(1, canvas.clientHeight)
          if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(chh * dpr)) {
            canvas.width = Math.round(cw * dpr)
            canvas.height = Math.round(chh * dpr)
          }
          const ctx = canvas.getContext('2d')
          if (!ctx) return
          const st = R.current
          const b = st.board
          const v = st.view
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
          ctx.clearRect(0, 0, cw, chh)
          // backdrop
          ctx.fillStyle = '#0b0d10'
          ctx.fillRect(0, 0, cw, chh)
          if (!b) return
          const scale = v.scale
          const tx = v.tx
          const ty = v.ty
          const worldW = b.canvas.width
          const worldH = b.canvas.height
          // page (canvas) area
          ctx.save()
          ctx.translate(tx, ty)
          ctx.scale(scale, scale)
          ctx.fillStyle = '#12161c'
          ctx.fillRect(0, 0, worldW, worldH)
          // background image
          const bg = b.canvas.background
          const img = bgRef.current.src === bg?.src ? bgRef.current.img : null
          if (bg?.type === 'image' && img && bg.visible !== false) {
            ctx.globalAlpha = clampNum(Number(bg.opacity ?? 1), 0, 1)
            ctx.imageSmoothingEnabled = scale < 1.5
            ctx.drawImage(img, 0, 0, worldW, worldH)
            ctx.globalAlpha = 1
          }
          // grid
          const g = st.ext?.grid
          if (st.showGrid && g) {
            const cwpx = g.cellWidth || 16
            const chpx = g.cellHeight || 16
            const cellPx = Math.min(cwpx, chpx) * scale
            if (cellPx >= 4) {
              const major = 8
              const ox = g.originX || 0
              const oy = g.originY || 0
              ctx.lineWidth = 1 / scale
              for (let x = ox; x <= worldW; x += cwpx) {
                const idx = Math.round((x - ox) / cwpx)
                ctx.strokeStyle = idx % major === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.06)'
                ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, worldH); ctx.stroke()
              }
              for (let y = oy; y <= worldH; y += chpx) {
                const idx = Math.round((y - oy) / chpx)
                ctx.strokeStyle = idx % major === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.06)'
                ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(worldW, y); ctx.stroke()
              }
            }
          }
          // canvas border
          ctx.strokeStyle = 'rgba(255,255,255,0.25)'
          ctx.lineWidth = 1.5 / scale
          ctx.strokeRect(0, 0, worldW, worldH)

          const hiddenLayers = new Set((b.layers ?? []).filter(l => l.visible === false).map(l => l.id))
          const px = (n) => 1 / scale
          const drawShape = (shape, color, selected, alpha) => {
            if (!shape) return
            ctx.save()
            ctx.globalAlpha = alpha ?? 1
            ctx.lineJoin = 'round'
            ctx.lineCap = 'round'
            ctx.strokeStyle = color
            ctx.fillStyle = `${color}26`
            if (shape.kind === 'point') {
              const r = 6 * px(1)
              ctx.beginPath(); ctx.arc(shape.x, shape.y, r, 0, Math.PI * 2)
              ctx.fillStyle = color; ctx.fill()
              ctx.lineWidth = 2 * px(1); ctx.strokeStyle = '#0b0d10'; ctx.stroke()
              ctx.beginPath(); ctx.arc(shape.x, shape.y, r + 1.5 * px(1), 0, Math.PI * 2)
              ctx.lineWidth = 1.4 * px(1); ctx.strokeStyle = color; ctx.stroke()
            } else if (shape.kind === 'line') {
              ctx.beginPath(); ctx.moveTo(shape.x1, shape.y1); ctx.lineTo(shape.x2, shape.y2)
              ctx.lineWidth = (selected ? 3.4 : 2.6) * px(1); ctx.strokeStyle = color; ctx.stroke()
              if (shape.arrow) drawArrowHead(ctx, shape.x1, shape.y1, shape.x2, shape.y2, color, 11 * px(1))
            } else if (shape.kind === 'rect') {
              ctx.beginPath(); ctx.rect(shape.x, shape.y, shape.w, shape.h)
              ctx.fill(); ctx.lineWidth = (selected ? 3.2 : 2.4) * px(1); ctx.stroke()
            } else if (shape.kind === 'ellipse') {
              ctx.beginPath(); ctx.ellipse(shape.cx, shape.cy, shape.rx, shape.ry, 0, 0, Math.PI * 2)
              ctx.fill(); ctx.lineWidth = (selected ? 3.2 : 2.4) * px(1); ctx.stroke()
            } else if (shape.points && shape.points.length > 0) {
              ctx.beginPath()
              ctx.moveTo(shape.points[0][0], shape.points[0][1])
              for (let i = 1; i < shape.points.length; i += 1) ctx.lineTo(shape.points[i][0], shape.points[i][1])
              if (shape.kind === 'polygon') { ctx.closePath(); ctx.fill() } else if (shape.closed) ctx.closePath()
              ctx.lineWidth = (selected ? 3.2 : 2.4) * px(1); ctx.stroke()
              if (shape.arrow && shape.points.length >= 2) {
                const n = shape.points.length
                drawArrowHead(ctx, shape.points[n - 2][0], shape.points[n - 2][1], shape.points[n - 1][0], shape.points[n - 1][1], color, 11 * px(1))
              }
            }
            ctx.restore()
          }
          const drawArrowHead = (c, x1, y1, x2, y2, color, size) => {
            const ang = Math.atan2(y2 - y1, x2 - x1)
            c.save()
            c.fillStyle = color
            c.beginPath()
            c.moveTo(x2, y2)
            c.lineTo(x2 - Math.cos(ang - 0.42) * size, y2 - Math.sin(ang - 0.42) * size)
            c.lineTo(x2 - Math.cos(ang + 0.42) * size, y2 - Math.sin(ang + 0.42) * size)
            c.closePath(); c.fill(); c.restore()
          }
          // scope: only direct children of the current scope are editable/visible; the parent itself is context
          const scopeNow = st.scopeId || ''
          const scopeAnns = b.annotations.filter(a => (a.parentId || '') === scopeNow)
          const ctxParent = scopeNow !== '' ? (b.annotations.find(a => a.id === scopeNow) ?? null) : null
          if (ctxParent) {
            const pb = shapeBounds(ctxParent.shape)
            ctx.save()
            ctx.fillStyle = 'rgba(6,8,12,0.55)'
            const x0 = clampNum(pb.x, 0, worldW)
            const y0 = clampNum(pb.y, 0, worldH)
            const x1 = clampNum(pb.x + pb.w, 0, worldW)
            const y1 = clampNum(pb.y + pb.h, 0, worldH)
            if (y0 > 0) ctx.fillRect(0, 0, worldW, y0)
            if (y1 < worldH) ctx.fillRect(0, y1, worldW, worldH - y1)
            if (x0 > 0) ctx.fillRect(0, y0, x0, y1 - y0)
            if (x1 < worldW) ctx.fillRect(x1, y0, worldW - x1, y1 - y0)
            ctx.strokeStyle = ctxParent.color || '#ffd166'
            ctx.lineWidth = 3 * px(1)
            ctx.setLineDash([12 * px(1), 7 * px(1)])
            ctx.strokeRect(pb.x - 3 * px(1), pb.y - 3 * px(1), pb.w + 6 * px(1), pb.h + 6 * px(1))
            ctx.setLineDash([])
            ctx.restore()
          }
          const scopeVisibleIds = new Set(scopeAnns.filter(a => !hiddenLayers.has(a.layer)).map(a => a.id))
          if (ctxParent && !hiddenLayers.has(ctxParent.layer)) scopeVisibleIds.add(ctxParent.id)
          // labels need screen-space measurement; collect after shapes
          const labels = []
          const linkLabels = []
          const timelineRegionIds = new Set((Array.isArray(b.timelines) ? b.timelines : []).map(tl => tl.regionId).filter(Boolean))
          for (const ann of scopeAnns) {
            if (hiddenLayers.has(ann.layer)) continue
            const isSel = ann.id === st.selectedId
            // timeline regions: warm dashed outline + subtle tint over their bounds
            if (timelineRegionIds.has(ann.id) && isAreaShape(ann.shape)) {
              const tbd = shapeBounds(ann.shape)
              ctx.save()
              ctx.fillStyle = 'rgba(255,209,102,0.06)'
              ctx.fillRect(tbd.x, tbd.y, tbd.w, tbd.h)
              ctx.strokeStyle = 'rgba(255,209,102,0.92)'
              ctx.lineWidth = 2 * px(1)
              ctx.setLineDash([10 * px(1), 6 * px(1)])
              ctx.strokeRect(tbd.x - 7 * px(1), tbd.y - 7 * px(1), tbd.w + 14 * px(1), tbd.h + 14 * px(1))
              ctx.restore()
            }
            drawShape(ann.shape, ann.color || '#64b5f6', isSel)
            // link-source highlight (link tool waits for the target annotation)
            if (ann.id === st.linkSourceId) {
              const lb = shapeBounds(ann.shape)
              ctx.save()
              ctx.strokeStyle = '#ffd166'
              ctx.lineWidth = 3 * px(1)
              ctx.setLineDash([8 * px(1), 5 * px(1)])
              ctx.strokeRect(lb.x - 9 * px(1), lb.y - 9 * px(1), lb.w + 18 * px(1), lb.h + 18 * px(1))
              ctx.restore()
            }
            // offset direction indicator: dashed arrow from the annotation anchor
            if (ann.offset) {
              const anchor = shapeAnchor(ann.shape)
              const ex = anchor.x + Number(ann.offset.dx || 0)
              const ey = anchor.y + Number(ann.offset.dy || 0)
              const ocol = '#ffd166'
              ctx.save()
              ctx.strokeStyle = ocol
              ctx.lineWidth = 2.8 * px(1)
              ctx.lineCap = 'round'
              ctx.setLineDash([9 * px(1), 5 * px(1)])
              ctx.beginPath(); ctx.moveTo(anchor.x, anchor.y); ctx.lineTo(ex, ey); ctx.stroke()
              ctx.setLineDash([])
              drawArrowHead(ctx, anchor.x, anchor.y, ex, ey, ocol, 12 * px(1))
              ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#0b0d10'; ctx.lineWidth = 1.4 * px(1)
              ctx.beginPath(); ctx.arc(anchor.x, anchor.y, 3.6 * px(1), 0, Math.PI * 2); ctx.fill(); ctx.stroke()
              ctx.restore()
            }
            if (isSel) {
              ctx.save()
              ctx.strokeStyle = 'rgba(255,255,255,0.85)'
              ctx.lineWidth = 1.2 * px(1)
              ctx.setLineDash([6 * px(1), 4 * px(1)])
              ctx.globalAlpha = 0.8
              ctx.beginPath(); ctx.rect(shapeBounds(ann.shape).x - 6 * px(1), shapeBounds(ann.shape).y - 6 * px(1), shapeBounds(ann.shape).w + 12 * px(1), shapeBounds(ann.shape).h + 12 * px(1)); ctx.stroke()
              ctx.restore()
            }
            labels.push({ ann, isSel })
          }
          // physical arrow links: straight segments through optional waypoints (non-physical = graph/list only)
          const annById = new Map(b.annotations.map(a => [a.id, a]))
          for (const link of (b.links ?? [])) {
            if (link.physical === false) continue
            const fromAnn = annById.get(link.from)
            const toAnn = annById.get(link.to)
            if (!fromAnn || !toAnn) continue
            if (!scopeVisibleIds.has(link.from) || !scopeVisibleIds.has(link.to)) continue
            if (hiddenLayers.has(fromAnn.layer) || hiddenLayers.has(toAnn.layer)) continue
            const pts = linkPathPoints(fromAnn.shape, toAnn.shape, link.waypoints)
            const isLinkSel = link.id === st.selectedLinkId
            const lcolor = link.color || '#ffd166'
            ctx.save()
            ctx.strokeStyle = lcolor
            ctx.lineWidth = (isLinkSel ? 4 : 2.8) * px(1)
            ctx.lineCap = 'round'
            ctx.lineJoin = 'round'
            if (link.dashed) ctx.setLineDash([9 * px(1), 6 * px(1)])
            ctx.beginPath()
            ctx.moveTo(pts[0].x, pts[0].y)
            for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y)
            ctx.stroke()
            ctx.setLineDash([])
            const last = pts[pts.length - 1]
            const prevLast = pts[pts.length - 2]
            drawArrowHead(ctx, prevLast.x, prevLast.y, last.x, last.y, lcolor, 12 * px(1))
            if (link.bidirectional) {
              const second = pts[1]
              drawArrowHead(ctx, second.x, second.y, pts[0].x, pts[0].y, lcolor, 12 * px(1))
            }
            if (isLinkSel) {
              for (const w of (Array.isArray(link.waypoints) ? link.waypoints : [])) {
                const r = 5 * px(1)
                ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#0b0d10'; ctx.lineWidth = 1.6 * px(1)
                ctx.beginPath(); ctx.rect(w.x - r, w.y - r, r * 2, r * 2); ctx.fill(); ctx.stroke()
              }
              const mid = polylineMid(pts)
              ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.strokeStyle = '#0b0d10'; ctx.lineWidth = 1.2 * px(1)
              ctx.beginPath(); ctx.arc(mid.x, mid.y, 3 * px(1), 0, Math.PI * 2); ctx.fill(); ctx.stroke()
            }
            ctx.restore()
            linkLabels.push({ link, points: pts, mid: polylineMid(pts), isLinkSel, color: lcolor })
          }
          // draft preview
          if (st.draft) {
            const d = st.draft
            ctx.save()
            ctx.setLineDash([5 * px(1), 4 * px(1)])
            const col = d.color || '#ffffff'
            if (d.kind === 'rect' && d.start) {
              ctx.strokeStyle = col; ctx.lineWidth = 2 * px(1)
              ctx.strokeRect(Math.min(d.start.x, d.cur.x), Math.min(d.start.y, d.cur.y), Math.abs(d.cur.x - d.start.x), Math.abs(d.cur.y - d.start.y))
            } else if (d.kind === 'ellipse' && d.start) {
              const cx = (d.start.x + d.cur.x) / 2, cy = (d.start.y + d.cur.y) / 2
              const rx = Math.abs(d.cur.x - d.start.x) / 2, ry = Math.abs(d.cur.y - d.start.y) / 2
              ctx.strokeStyle = col; ctx.lineWidth = 2 * px(1)
              ctx.beginPath(); ctx.ellipse(cx, cy, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2); ctx.stroke()
            } else if (d.kind === 'line' && d.start) {
              ctx.strokeStyle = col; ctx.lineWidth = 2 * px(1)
              ctx.beginPath(); ctx.moveTo(d.start.x, d.start.y); ctx.lineTo(d.cur.x, d.cur.y); ctx.stroke()
              if (d.arrow) drawArrowHead(ctx, d.start.x, d.start.y, d.cur.x, d.cur.y, col, 11 * px(1))
            } else if ((d.kind === 'polyline' || d.kind === 'polygon' || d.kind === 'freehand') && d.points && d.points.length > 0) {
              ctx.strokeStyle = col; ctx.lineWidth = 2 * px(1)
              ctx.beginPath(); ctx.moveTo(d.points[0][0], d.points[0][1])
              for (let i = 1; i < d.points.length; i += 1) ctx.lineTo(d.points[i][0], d.points[i][1])
              if (d.cur) ctx.lineTo(d.cur.x, d.cur.y)
              if (d.kind === 'polygon' && d.points.length >= 2 && d.cur) ctx.lineTo(d.points[0][0], d.points[0][1])
              ctx.stroke()
              if (d.kind !== 'freehand') {
                ctx.setLineDash([])
                for (const p of d.points) {
                  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(p[0], p[1], 3.5 * px(1), 0, Math.PI * 2); ctx.fill()
                }
              }
            }
            ctx.restore()
          }
          // handles of selected annotation (world space; only when it belongs to the current scope)
          const selAnn = scopeAnns.find(a => a.id === st.selectedId)
          if (selAnn && !hiddenLayers.has(selAnn.layer)) {
            const hs = handlesOf(selAnn.shape)
            for (const hd of hs) {
              const r = 5 * px(1)
              ctx.save()
              ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#0b0d10'; ctx.lineWidth = 1.6 * px(1)
              ctx.beginPath(); ctx.rect(hd.x - r, hd.y - r, r * 2, r * 2); ctx.fill(); ctx.stroke()
              ctx.restore()
            }
          }
          ctx.restore()
          // labels in screen space (constant size)
          ctx.save()
          ctx.font = '11px "Microsoft YaHei", "PingFang SC", system-ui, sans-serif'
          ctx.textBaseline = 'middle'
          for (const { ann, isSel } of labels) {
            const lp = labelAnchor(ann.shape)
            const sx = lp.x * scale + tx
            const sy = lp.y * scale + ty
            if (sx < -220 || sy < -30 || sx > cw + 60 || sy > chh + 30) continue
            let label = ann.title || catById(ann.category)?.name || ann.category
            const tRefs = timelineRefsFor(b, ann.id)
            if (timelineRegionIds.has(ann.id)) label = `⏱ ${label}`
            if (tRefs.length > 0) label += ` · ${fmtT(tRefs[0].start)}–${fmtT(tRefs[0].start + tRefs[0].duration)}s`
            const wText = ctx.measureText(label).width
            ctx.fillStyle = isSel ? 'rgba(10,12,16,0.9)' : 'rgba(10,12,16,0.72)'
            ctx.fillRect(sx - 3, sy - 8, wText + 10, 16)
            ctx.fillStyle = timelineRegionIds.has(ann.id) ? '#ffd166' : (ann.color || '#64b5f6')
            ctx.fillText(label, sx + 2, sy + 0.5)
            if (isSel) {
              ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1
              ctx.strokeRect(sx - 3, sy - 8, wText + 10, 16)
            }
            if (ann.offset) {
              const anchor = shapeAnchor(ann.shape)
              const ex = anchor.x + Number(ann.offset.dx || 0)
              const ey = anchor.y + Number(ann.offset.dy || 0)
              const osx = ex * scale + tx
              const osy = ey * scale + ty
              if (osx > -160 && osy > -40 && osx < cw + 60 && osy < chh + 40) {
                const oi = offsetInfoClient(ann.offset, st.ext?.grid)
                const noteFull = oi.note || ''
                const noteText = noteFull.length > 28 ? `${noteFull.slice(0, 28)}…` : noteFull
                const olabel = offsetShortText(ann.offset, st.ext?.grid)
                ctx.font = '10px "Microsoft YaHei", "PingFang SC", system-ui, sans-serif'
                const geomW = ctx.measureText(olabel).width
                let noteW = 0
                if (noteText !== '') {
                  ctx.font = '11px "Microsoft YaHei", "PingFang SC", system-ui, sans-serif'
                  noteW = ctx.measureText(noteText).width
                }
                const plateW = Math.max(geomW, noteW) + 10
                const plateH = noteText !== '' ? 32 : 15
                ctx.fillStyle = 'rgba(10,12,16,0.84)'
                ctx.fillRect(osx + 6, osy + 5, plateW, plateH)
                let lineY = osy + 14
                if (noteText !== '') {
                  ctx.font = '11px "Microsoft YaHei", "PingFang SC", system-ui, sans-serif'
                  ctx.fillStyle = ann.color || '#ffd166'
                  ctx.fillText(noteText, osx + 11, osy + 14)
                  lineY = osy + 30
                }
                ctx.font = '10px "Microsoft YaHei", "PingFang SC", system-ui, sans-serif'
                ctx.fillStyle = '#ffd166'
                ctx.fillText(olabel, osx + 11, lineY)
                ctx.font = '11px "Microsoft YaHei", "PingFang SC", system-ui, sans-serif'
              }
            }
          }
          // arrow link labels (screen space, constant size)
          for (const { link, mid, isLinkSel, color: lc } of linkLabels) {
            const sx = mid.x * scale + tx
            const sy = mid.y * scale + ty
            if (sx < -200 || sy < -30 || sx > cw + 60 || sy > chh + 30) continue
            const label = `${link.label || t('linkDefaultLabel')}${link.bidirectional ? ' ↔' : ''}`
            const wText = ctx.measureText(label).width
            ctx.fillStyle = isLinkSel ? 'rgba(10,12,16,0.94)' : 'rgba(10,12,16,0.82)'
            ctx.fillRect(sx - wText / 2 - 6, sy - 9, wText + 12, 18)
            ctx.fillStyle = lc
            ctx.fillText(label, sx - wText / 2, sy + 0.5)
            if (isLinkSel) {
              ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1
              ctx.strokeRect(sx - wText / 2 - 6, sy - 9, wText + 12, 18)
            }
          }
          // offset direction pad: a draggable block (direction only; distance is numeric)
          if (selAnn && !hiddenLayers.has(selAnn.layer) && selAnn.offset) {
            const pad = offsetPadPos(selAnn.shape, selAnn.offset, scale, tx, ty)
            ctx.save()
            ctx.strokeStyle = 'rgba(255,209,102,0.6)'
            ctx.lineWidth = 1
            ctx.setLineDash([3, 4])
            ctx.beginPath(); ctx.moveTo(pad.ax, pad.ay); ctx.lineTo(pad.x, pad.y); ctx.stroke()
            ctx.setLineDash([])
            const half = 11
            const rx = pad.x - half
            const ry = pad.y - half
            const rw = half * 2
            const rh = half * 2
            const rr = 5
            ctx.beginPath()
            ctx.moveTo(rx + rr, ry); ctx.lineTo(rx + rw - rr, ry); ctx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + rr)
            ctx.lineTo(rx + rw, ry + rh - rr); ctx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - rr, ry + rh)
            ctx.lineTo(rx + rr, ry + rh); ctx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - rr)
            ctx.lineTo(rx, ry + rr); ctx.quadraticCurveTo(rx, ry, rx + rr, ry)
            ctx.closePath()
            ctx.fillStyle = '#ffd166'; ctx.strokeStyle = '#0b0d10'; ctx.lineWidth = 1.8
            ctx.fill(); ctx.stroke()
            ctx.save()
            ctx.translate(pad.x, pad.y)
            ctx.rotate(Math.atan2(Number(selAnn.offset.dy) || 0, Number(selAnn.offset.dx) || 0))
            ctx.fillStyle = '#0b0d10'
            ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-3, -4.5); ctx.lineTo(-3, 4.5); ctx.closePath(); ctx.fill()
            ctx.restore()
            const oi = offsetInfoClient(selAnn.offset, st.ext?.grid)
            const at = `${fmtT(oi.angle)}°`
            const aw = ctx.measureText(at).width
            ctx.fillStyle = 'rgba(10,12,16,0.82)'
            ctx.fillRect(pad.x + 14, pad.y - 20, aw + 8, 15)
            ctx.fillStyle = '#ffd166'
            ctx.fillText(at, pad.x + 18, pad.y - 12)
            ctx.restore()
          }
          // arrow-link rubber band while picking the target annotation
          if (st.tool === 'link' && st.linkSourceId !== '' && cursorPosRef.current) {
            const srcAnn = b.annotations.find(a => a.id === st.linkSourceId)
            if (srcAnn) {
              const sa = shapeAnchor(srcAnn.shape)
              const sxs = sa.x * scale + tx
              const sys = sa.y * scale + ty
              const cxs = cursorPosRef.current.x * scale + tx
              const cys = cursorPosRef.current.y * scale + ty
              ctx.save()
              ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.setLineDash([7, 5])
              ctx.beginPath(); ctx.moveTo(sxs, sys); ctx.lineTo(cxs, cys); ctx.stroke()
              ctx.setLineDash([])
              ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(cxs, cys, 4, 0, Math.PI * 2); ctx.fill()
              ctx.restore()
            }
          }
          ctx.restore()
        }, [catById, t])

        // repaint after each render
        useEffect(() => {
          paint()
        })

        // timeline bar dragging (window-level pointer listeners) — edits board.timelines items
        useEffect(() => {
          const finishDrag = () => {
            const d = timelineDragRef.current
            if (!d) return
            timelineDragRef.current = null
            if (!d.moved) return
            const latest = R.current.board
            if (latest) {
              if (d.origBoard) undoRef.current.push(d.origBoard)
              if (undoRef.current.length > 60) undoRef.current.shift()
              redoRef.current = []
              scheduleSave(latest)
            }
          }
          const onMove = (e) => {
            const d = timelineDragRef.current
            if (!d) return
            if (e.pointerType === 'mouse' && e.buttons === 0) { finishDrag(); return }
            if (Math.abs(e.clientX - d.startX) > 1) d.moved = true
            if (!d.moved) return
            const b = R.current.board
            if (!b) return
            const usable = Math.max(1, d.rect.width - 16)
            const dxSec = ((e.clientX - d.startX) / usable) * d.span
            const snap = 0.1
            const delta = Math.round(dxSec / snap) * snap
            const next = {
              ...b,
              timelines: (b.timelines ?? []).map(tl => {
                if (tl.id !== d.timelineId) return tl
                return {
                  ...tl,
                  updatedAt: nowIso(),
                  items: (tl.items ?? []).map(it => {
                    if (it.id !== d.itemId) return it
                    if (d.mode === 'move') return { ...it, start: round2(Math.max(0, d.origStart + delta)) }
                    return { ...it, duration: round2(Math.max(0.2, d.origDur + delta)) }
                  }),
                }
              }),
            }
            R.current.board = next
            setBoard(next)
            paint()
          }
          const onUp = () => finishDrag()
          window.addEventListener('pointermove', onMove)
          window.addEventListener('pointerup', onUp)
          window.addEventListener('pointercancel', onUp)
          return () => {
            window.removeEventListener('pointermove', onMove)
            window.removeEventListener('pointerup', onUp)
            window.removeEventListener('pointercancel', onUp)
          }
        }, [paint, scheduleSave])

        // ── pointer interaction ──
        const finishDraft = useCallback((d) => {
          const b = R.current.board
          if (!b || !d) return
          const catId = R.current.activeCategory || extCats[0]?.id || ''
          let ann = null
          if (d.kind === 'rect') {
            const x = Math.min(d.start.x, d.cur.x), y = Math.min(d.start.y, d.cur.y)
            const w = Math.abs(d.cur.x - d.start.x), h = Math.abs(d.cur.y - d.start.y)
            if (w >= 3 && h >= 3) ann = makeAnnotation('rect', { kind: 'rect', x: round2(x), y: round2(y), w: round2(w), h: round2(h) }, catId)
          } else if (d.kind === 'ellipse') {
            const cx = (d.start.x + d.cur.x) / 2, cy = (d.start.y + d.cur.y) / 2
            const rx = Math.abs(d.cur.x - d.start.x) / 2, ry = Math.abs(d.cur.y - d.start.y) / 2
            if (rx >= 2 && ry >= 2) ann = makeAnnotation('ellipse', { kind: 'ellipse', cx: round2(cx), cy: round2(cy), rx: round2(rx), ry: round2(ry) }, catId)
          } else if (d.kind === 'line') {
            if (Math.hypot(d.cur.x - d.start.x, d.cur.y - d.start.y) >= 4) {
              ann = makeAnnotation('line', { kind: 'line', x1: round2(d.start.x), y1: round2(d.start.y), x2: round2(d.cur.x), y2: round2(d.cur.y), arrow: d.arrow === true }, catId)
            }
          } else if (d.kind === 'freehand') {
            if (d.points && d.points.length >= 2) {
              ann = makeAnnotation('polyline', { kind: 'polyline', points: d.points.map(p => [round2(p[0]), round2(p[1])]), arrow: false }, catId)
            }
          } else if (d.kind === 'polyline' || d.kind === 'polygon') {
            // drop duplicate consecutive vertices (double-click can add the same point twice)
            const clean = []
            for (const p of (d.points ?? [])) {
              const q = [round2(p[0]), round2(p[1])]
              if (clean.length === 0 || Math.hypot(clean[clean.length - 1][0] - q[0], clean[clean.length - 1][1] - q[1]) > 0.6) clean.push(q)
            }
            if (d.kind === 'polygon' && clean.length >= 3) {
              ann = makeAnnotation('polygon', { kind: 'polygon', points: clean }, catId)
            } else if (d.kind === 'polyline' && clean.length >= 2) {
              ann = makeAnnotation('polyline', { kind: 'polyline', points: clean, arrow: d.arrow === true }, catId)
            }
          }
          R.current.draft = null
          setDraft(null)
          dragRef.current = null
          if (ann) addAnnotation(ann)
        }, [addAnnotation, extCats, makeAnnotation])

        const onPointerDown = useCallback((e) => {
          const b = R.current.board
          if (!b || R.current.busy) return
          const canvas = canvasRef.current
          if (!canvas) return
          if (e.button !== 2) {
            e.preventDefault()
            canvas.setPointerCapture?.(e.pointerId)
          }
          const p = screenToWorld(e.clientX, e.clientY)
          const st = R.current
          if (st.contextMenu) setContextMenu(null)
          if (st.viewOnly) {
            // view mode: only pan/zoom, never select or edit
            if (e.button === 0 || e.button === 1) {
              dragRef.current = { mode: 'pan', sx: e.clientX, sy: e.clientY, tx: st.view.tx, ty: st.view.ty }
            }
            return
          }
          // pan: middle button or space held (select tool on empty starts pan below)
          if (e.button === 1 || keyRef.current.space) {
            dragRef.current = { mode: 'pan', sx: e.clientX, sy: e.clientY, tx: st.view.tx, ty: st.view.ty }
            return
          }
          if (e.button === 2) {
            // right-click: finish polyline / cancel draft (context menu is handled in onContextMenu)
            if (st.draft) finishDraft(st.draft)
            return
          }
          // pending endpoint picking from the annotation context menu: set source/target → click the other annotation
          if (st.linkPick) {
            const ltol = 8 / st.view.scale
            const hiddenLp = new Set((b.layers ?? []).filter(l => l.visible === false).map(l => l.id))
            const scopeNowLp = st.scopeId || ''
            const visibleLp = b.annotations.filter(a => (a.parentId || '') === scopeNowLp && !hiddenLp.has(a.layer)).slice().reverse()
            let hitLp = null
            for (const ann of visibleLp) {
              if (hitShape(ann.shape, p.x, p.y, ltol).hit) { hitLp = ann; break }
            }
            if (hitLp === null) {
              for (const ann of visibleLp) {
                if (hitShape(ann.shape, p.x, p.y, ltol).inside) { hitLp = ann; break }
              }
            }
            if (hitLp === null) {
              setLinkPick(null)
              toastNow(t('linkPickCancelled'))
              return
            }
            if (hitLp.id === st.linkPick.id) {
              toastNow(t('linkPickSame'))
              return
            }
            if (isLayerLocked(hitLp.layer)) return
            const fromId = st.linkPick.role === 'source' ? st.linkPick.id : hitLp.id
            const toId = st.linkPick.role === 'source' ? hitLp.id : st.linkPick.id
            const existingLp = (b.links ?? []).find(l => l.from === fromId && l.to === toId)
            if (existingLp) {
              setSelectedLinkId(existingLp.id)
              setLinkPick(null)
              return
            }
            const linkLp = {
              id: makeLinkIdClient(), from: fromId, to: toId,
              label: '', description: '', color: '#ffd166', bidirectional: false, dashed: false, physical: true,
              author: 'manual', createdAt: nowIso(), updatedAt: nowIso(),
            }
            commitBoard((bb) => {
              bb.links = Array.isArray(bb.links) ? bb.links : []
              bb.links.push(linkLp)
            }, { undoable: true })
            setSelectedLinkId(linkLp.id)
            setLinkPick(null)
            toastNow(t('toastLinkAdded'))
            return
          }
          if (st.tool === 'select') {
            const tol = 8 / st.view.scale
            const hiddenLayersSel = new Set((b.layers ?? []).filter(l => l.visible === false).map(l => l.id))
            // 1) handles of selected annotation (only when in the current scope, layer visible and unlocked)
            const scopeNow = st.scopeId || ''
            const selAnn = b.annotations.find(a => a.id === st.selectedId && (a.parentId || '') === scopeNow)
            // selected link's bend points can be dragged
            const selLinkNow = (b.links ?? []).find(l => l.id === st.selectedLinkId)
            if (selLinkNow && selLinkNow.physical !== false && Array.isArray(selLinkNow.waypoints)) {
              for (let wi = 0; wi < selLinkNow.waypoints.length; wi += 1) {
                const w = selLinkNow.waypoints[wi]
                if (Math.hypot(p.x - w.x, p.y - w.y) <= Math.max(tol, 10 / st.view.scale)) {
                  dragRef.current = { mode: 'link-waypoint', linkId: selLinkNow.id, waypointIndex: wi, origBoard: clone(b) }
                  return
                }
              }
            }
            if (selAnn && !isLayerLocked(selAnn.layer) && !hiddenLayersSel.has(selAnn.layer)) {
              for (const hd of handlesOf(selAnn.shape)) {
                if (Math.hypot(p.x - hd.x, p.y - hd.y) <= Math.max(tol, 9 / st.view.scale)) {
                  dragRef.current = { mode: 'handle', annId: selAnn.id, handleId: hd.id, origBoard: clone(b) }
                  return
                }
              }
              // draggable offset direction pad (screen-space block at a fixed ring radius)
              if (selAnn.offset) {
                const pad = offsetPadPos(selAnn.shape, selAnn.offset, st.view.scale, st.view.tx, st.view.ty)
                const spx = p.x * st.view.scale + st.view.tx
                const spy = p.y * st.view.scale + st.view.ty
                if (Math.hypot(spx - pad.x, spy - pad.y) <= 15) {
                  const anchor0 = shapeAnchor(selAnn.shape)
                  const curAng = Math.atan2(Number(selAnn.offset.dy) || 0, Number(selAnn.offset.dx) || 0)
                  const pointerAng = Math.atan2(p.y - anchor0.y, p.x - anchor0.x)
                  const startDist = Math.hypot(Number(selAnn.offset.dx) || 0, Number(selAnn.offset.dy) || 0) || 32
                  dragRef.current = { mode: 'offset-dir', annId: selAnn.id, origBoard: clone(b), angleOffset: curAng - pointerAng, dist: startDist }
                  return
                }
              }
            }
            // 2) hit test: edges/points first, then interiors (only annotations in the current scope)
            const hidden = hiddenLayersSel
            const visible = b.annotations.filter(a => (a.parentId || '') === scopeNow && !hidden.has(a.layer)).slice().reverse()
            const allowedIds = new Set(visible.map(a => a.id))
            if (scopeNow !== '') allowedIds.add(scopeNow) // context-parent links are drawn and clickable
            const allowedOffsetIds = new Set(visible.map(a => a.id))
            let hitAnn = null
            for (const ann of visible) {
              const r = hitShape(ann.shape, p.x, p.y, tol)
              if (r.hit) { hitAnn = ann; break }
            }
            // edges/points win; then link curves and offset arrows (so they stay selectable over large region fills)
            if (hitAnn === null) {
              const hitLink = linkHitTest(b, p, tol * 1.15, allowedIds)
              if (hitLink !== null) {
                setSelectedLinkId(hitLink.id)
                return
              }
              const hitOffsetAnn = offsetHitTest(b, p, tol, allowedOffsetIds)
              if (hitOffsetAnn !== null) {
                setSelectedId(hitOffsetAnn.id)
                return
              }
              for (const ann of visible) {
                const r = hitShape(ann.shape, p.x, p.y, tol)
                if (r.inside) { hitAnn = ann; break }
              }
            }
            if (hitAnn !== null) {
              setSelectedId(hitAnn.id)
              if ((b.layers ?? []).some(l => l.id === hitAnn.layer && l.locked)) return
              dragRef.current = { mode: 'move', annId: hitAnn.id, start: p, orig: clone(hitAnn.shape), origBoard: clone(b), startClient: { x: e.clientX, y: e.clientY } }
            } else {
              setSelectedId('')
              setSelectedLinkId('')
              dragRef.current = { mode: 'pan', sx: e.clientX, sy: e.clientY, tx: st.view.tx, ty: st.view.ty }
            }
            return
          }
          // link tool: click the source annotation, then the target annotation
          if (st.tool === 'link') {
            const ltol = 8 / st.view.scale
            const hidden = new Set((b.layers ?? []).filter(l => l.visible === false).map(l => l.id))
            const scopeNow = st.scopeId || ''
            const visible = b.annotations.filter(a => (a.parentId || '') === scopeNow && !hidden.has(a.layer)).slice().reverse()
            let hitAnn = null
            for (const ann of visible) {
              const r = hitShape(ann.shape, p.x, p.y, ltol)
              if (r.hit) { hitAnn = ann; break }
            }
            if (hitAnn === null) {
              for (const ann of visible) {
                const r = hitShape(ann.shape, p.x, p.y, ltol)
                if (r.inside) { hitAnn = ann; break }
              }
            }
            if (hitAnn === null) return
            const srcId = R.current.linkSourceId
            if (!srcId || !visible.some(a => a.id === srcId)) {
              setLinkSourceId(hitAnn.id)
              setSelectedId(hitAnn.id)
              return
            }
            if (hitAnn.id === srcId) {
              setLinkSourceId('')
              return
            }
            if (isLayerLocked(hitAnn.layer)) return
            const existing = (b.links ?? []).find(l => l.from === srcId && l.to === hitAnn.id)
            if (existing) {
              // keep the source active so more targets can be added right away
              setSelectedLinkId(existing.id)
              toastNow(t('linkKeepAdding'))
              return
            }
            const link = {
              id: makeLinkIdClient(), from: srcId, to: hitAnn.id,
              label: '', description: '', color: '#ffd166', bidirectional: false, dashed: false, physical: true,
              author: 'manual', createdAt: nowIso(), updatedAt: nowIso(),
            }
            commitBoard((bb) => {
              bb.links = Array.isArray(bb.links) ? bb.links : []
              bb.links.push(link)
            }, { undoable: true })
            // keep source + link tool active: one annotation can point to many others
            setSelectedLinkId(link.id)
            toastNow(t('toastLinkAdded'))
            return
          }
          // drawing tools
          const cat = catById(st.activeCategory)
          const color = cat?.color ?? '#64b5f6'
          if (st.tool === 'point') {
            const sp = snapPoint(p.x, p.y, true)
            const ann = makeAnnotation('point', { kind: 'point', x: sp.x, y: sp.y }, st.activeCategory)
            addAnnotation(ann)
            return
          }
          if (st.tool === 'line') {
            const sp = snapPoint(p.x, p.y, false)
            const d = { kind: 'line', start: sp, cur: sp, arrow: cat?.defaultShape === 'line' || cat?.id === 'line', color }
            setDraftBoth(d)
            dragRef.current = { mode: 'draft-line', color }
            return
          }
          if (st.tool === 'rect' || st.tool === 'ellipse') {
            const sp = snapPoint(p.x, p.y, false)
            setDraftBoth({ kind: st.tool, start: sp, cur: sp, color })
            dragRef.current = { mode: 'draft-box', color }
            return
          }
          if (st.tool === 'freehand') {
            const sp = { x: round2(p.x), y: round2(p.y) }
            setDraftBoth({ kind: 'freehand', points: [[sp.x, sp.y]], cur: sp, color })
            dragRef.current = { mode: 'draft-freehand', last: sp, color }
            return
          }
          if (st.tool === 'polyline' || st.tool === 'polygon') {
            const sp = snapPoint(p.x, p.y, false)
            const cur = R.current.draft
            if (cur && (cur.kind === 'polyline' || cur.kind === 'polygon')) {
              // close polygon when clicking near first point
              if (cur.kind === 'polygon' && cur.points.length >= 3) {
                const first = cur.points[0]
                if (Math.hypot(sp.x - first[0], sp.y - first[1]) <= 10 / st.view.scale) {
                  finishDraft({ ...cur, cur: sp })
                  return
                }
              }
              const next = { ...cur, points: [...cur.points, [sp.x, sp.y]], cur: sp }
              setDraftBoth(next)
            } else {
              const d = { kind: st.tool, points: [[sp.x, sp.y]], cur: sp, arrow: st.tool === 'polyline' && cat?.id === 'route', color }
              setDraftBoth(d)
            }
            return
          }
        }, [addAnnotation, catById, commitBoard, finishDraft, isLayerLocked, makeAnnotation, screenToWorld, setDraftBoth, setSelectedId, setSelectedLinkId, snapPoint, toastNow, t])

        const onPointerMove = useCallback((e) => {
          const p = screenToWorld(e.clientX, e.clientY)
          cursorPosRef.current = p
          if (coordRef.current) {
            const g = R.current.ext?.grid
            const tx = round2(p.x)
            const ty = round2(p.y)
            let txt = t('coords', { x: tx, y: ty })
            if (g) {
              const gx = (p.x - (g.originX || 0)) / (g.cellWidth || 16)
              const gy = (p.y - (g.originY || 0)) / (g.cellHeight || 16)
              txt += ` · 格 ${Math.round(gx * 100) / 100}, ${Math.round(gy * 100) / 100} (${Math.floor(gx)},${Math.floor(gy)})`
            }
            coordRef.current.textContent = txt
          }
          const d = dragRef.current
          const st = R.current
          if (d === null) {
            // update polyline/polygon preview cursor
            const curDraft = R.current.draft
            if (curDraft && (curDraft.kind === 'polyline' || curDraft.kind === 'polygon')) {
              setDraftBoth({ ...curDraft, cur: snapPoint(p.x, p.y, false) })
            }
            // repaint the arrow-link rubber band while picking the target
            if (R.current.tool === 'link' && R.current.linkSourceId !== '') paint()
            return
          }
          if (d.mode === 'pan') {
            const canvas = canvasRef.current
            const vw = Math.max(1, canvas?.clientWidth ?? R.current.canvasSize.w)
            const vh = Math.max(1, canvas?.clientHeight ?? R.current.canvasSize.h)
            const next = clampViewToContent({ scale: st.view.scale, tx: d.tx + (e.clientX - d.sx), ty: d.ty + (e.clientY - d.sy) }, st.board, vw, vh)
            setView(next)
            return
          }
          if (d.mode === 'draft-line' || d.mode === 'draft-box') {
            const curDraft = R.current.draft
            if (!curDraft) return
            const sp = snapPoint(p.x, p.y, false)
            setDraftBoth({ ...curDraft, cur: sp })
            return
          }
          if (d.mode === 'draft-freehand') {
            const dx = p.x - d.last.x
            const dy = p.y - d.last.y
            if (Math.hypot(dx, dy) * st.view.scale >= 3) {
              d.last = { x: round2(p.x), y: round2(p.y) }
              const curDraft = R.current.draft
              if (curDraft) setDraftBoth({ ...curDraft, points: [...curDraft.points, [d.last.x, d.last.y]], cur: d.last })
            }
            return
          }
          if (d.mode === 'offset-dir') {
            // drag the direction pad: only the direction changes, the numeric distance is kept
            if (e.movementX !== 0 || e.movementY !== 0) d.moved = true
            const b = st.board
            if (!b) return
            const idx = b.annotations.findIndex(a => a.id === d.annId)
            if (idx < 0) return
            const ann = b.annotations[idx]
            if (!ann.offset) return
            const anchor = shapeAnchor(ann.shape)
            const dist = (Number.isFinite(Number(d.dist)) && Number(d.dist) > 0) ? Number(d.dist) : (Math.hypot(Number(ann.offset.dx) || 0, Number(ann.offset.dy) || 0) || 32)
            const ang = Math.atan2(p.y - anchor.y, p.x - anchor.x) + (d.angleOffset || 0)
            const dx = round2(Math.cos(ang) * dist)
            const dy = round2(Math.sin(ang) * dist)
            R.current.board = { ...b, annotations: b.annotations.map((a, i) => i === idx ? { ...a, offset: { ...ann.offset, dx, dy } } : a) }
            setBoard(R.current.board)
            paint()
            return
          }
          if (d.mode === 'handle') {
            if (e.movementX !== 0 || e.movementY !== 0) d.moved = true
            const sp = d.handleId === 'p' ? snapPoint(p.x, p.y, true) : snapPoint(p.x, p.y, false)
            const canvas = canvasRef.current
            const b = st.board
            if (!b) return
            const ann = b.annotations.find(a => a.id === d.annId)
            if (!ann) return
            const nextShape = moveHandle(ann.shape, d.handleId, sp.x, sp.y)
            // live preview: mutate a temp copy only in canvas (avoid saving every move); simple approach: commit with undoable false but no autosave until up
            const idx = b.annotations.findIndex(a => a.id === d.annId)
            R.current.board = { ...b, annotations: b.annotations.map((a, i) => i === idx ? { ...a, shape: nextShape } : a) }
            setBoard(R.current.board)
            paint()
            return
          }
          if (d.mode === 'link-waypoint') {
            if (e.movementX !== 0 || e.movementY !== 0) d.moved = true
            const b = st.board
            if (!b) return
            R.current.board = {
              ...b,
              links: (b.links ?? []).map(l => l.id !== d.linkId ? l : {
                ...l,
                waypoints: (l.waypoints ?? []).map((w, i) => i === d.waypointIndex ? { x: round2(p.x), y: round2(p.y) } : w),
              }),
            }
            setBoard(R.current.board)
            paint()
            return
          }
          if (d.mode === 'move') {
            const canvas = canvasRef.current
            const b = st.board
            if (!b || !canvas) return
            if (Math.abs(e.clientX - d.startClient.x) > 1 || Math.abs(e.clientY - d.startClient.y) > 1) d.moved = true
            if (!d.moved) return
            const dx = (e.clientX - d.startClient.x) / st.view.scale
            const dy = (e.clientY - d.startClient.y) / st.view.scale
            let mx = dx, my = dy
            if (st.gridSnap && st.ext?.grid) {
              const cw = st.ext.grid.cellWidth || 16, ch = st.ext.grid.cellHeight || 16
              mx = Math.round(mx / cw) * cw
              my = Math.round(my / ch) * ch
            }
            const nextShape = moveShapeBy(d.orig, mx, my)
            const idx = b.annotations.findIndex(a => a.id === d.annId)
            if (idx < 0) return
            const kidIds = descendantsOf(d.origBoard ?? b, d.annId)
            const origMap = new Map((d.origBoard?.annotations ?? []).map(a => [a.id, a]))
            R.current.board = {
              ...b,
              annotations: b.annotations.map((a, i) => {
                if (i === idx) return { ...a, shape: nextShape }
                if (kidIds.has(a.id)) {
                  const oa = origMap.get(a.id)
                  if (oa) return { ...a, shape: moveShapeBy(oa.shape, mx, my) }
                }
                return a
              }),
            }
            setBoard(R.current.board)
            paint()
          }
        }, [paint, screenToWorld, setDraftBoth, snapPoint, t])

        const onPointerUp = useCallback((e) => {
          const d = dragRef.current
          dragRef.current = null
          if (d === null) return
          const st = R.current
          const b = st.board
          if (!b) return
          if (d.mode === 'draft-line' || d.mode === 'draft-box') {
            const cur = R.current.draft
            if (cur) {
              if (d.mode === 'draft-line') {
                const p = screenToWorld(e.clientX, e.clientY)
                const sp = snapPoint(p.x, p.y, false)
                finishDraft({ ...cur, cur: sp })
              } else {
                finishDraft(cur)
              }
            } else {
              R.current.draft = null
              setDraft(null)
            }
            return
          }
          if (d.mode === 'draft-freehand') {
            const cur = R.current.draft
            if (cur) finishDraft(cur)
            return
          }
          if (d.mode === 'handle' || d.mode === 'move' || d.mode === 'offset-dir' || d.mode === 'link-waypoint') {
            const latest = R.current.board
            if (!latest) return
            if (!d.moved) {
              if (d.origBoard) {
                R.current.board = d.origBoard
                setBoard(d.origBoard)
                paint()
              }
              return
            }
            const fixed = clone(latest)
            if (d.mode === 'link-waypoint') {
              const lk = (fixed.links ?? []).find(l => l.id === d.linkId)
              if (lk) lk.updatedAt = nowIso()
            }
            const ann = fixed.annotations.find(a => a.id === d.annId)
            if (ann) {
              ann.author = 'manual'
              ann.updatedAt = nowIso()
            }
            if (d.mode === 'move') {
              const kidIds = descendantsOf(d.origBoard ?? fixed, d.annId)
              for (const a of fixed.annotations) {
                if (!kidIds.has(a.id)) continue
                a.author = 'manual'
                a.updatedAt = nowIso()
              }
            }
            R.current.board = fixed
            setBoard(fixed)
            if (d.origBoard) undoRef.current.push(d.origBoard)
            else undoRef.current.push(clone(latest))
            if (undoRef.current.length > 60) undoRef.current.shift()
            redoRef.current = []
            scheduleSave(fixed)
            setInspectorTick(x => x + 1)
          }
        }, [finishDraft, paint, scheduleSave, screenToWorld, setDraft, snapPoint])

        const onPointerCancel = useCallback(() => {
          const d = dragRef.current
          dragRef.current = null
          if (d && (d.mode === 'move' || d.mode === 'handle' || d.mode === 'offset-dir' || d.mode === 'link-waypoint') && d.origBoard) {
            R.current.board = d.origBoard
            setBoard(d.origBoard)
            paint()
          }
          R.current.draft = null
          setDraft(null)
        }, [paint, setDraft])

        // store origBoard snapshot when starting move/handle drags (lazy: attach in pointerdown wrapper via effect is complex; simpler record on first move)
        // (handled below by capturing in onPointerDown through d.origBoard when possible)

        useEffect(() => {
          const onKey = (e) => {
            const tag = (e.target?.tagName ?? '').toLowerCase()
            const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
              e.preventDefault()
              if (saveTimerRef.current) { clearTimeout(saveTimerRef.current); saveTimerRef.current = null }
              void saveNow().then(ok => { if (ok) toastNow(t('toastSaved')) })
              return
            }
            if (e.code === 'Space' && !typing) {
              keyRef.current.space = true
              setSpaceDown(true)
              if (!e.repeat) e.preventDefault()
            }
            if (typing) return
            const mod = e.ctrlKey || e.metaKey
            const key = e.key.toLowerCase()
            if (e.key === 'Escape') {
              if (R.current.linkPick) { setLinkPick(null); toastNow(t('linkPickCancelled')); return }
              if (R.current.contextMenu) { setContextMenu(null); return }
              if (R.current.linkSourceId) { setLinkSourceId(''); if (R.current.tool === 'link') setTool('select'); return }
              if (R.current.selectedLinkId) { setSelectedLinkId(''); return }
              if (R.current.selectedId) { setSelectedId(''); return }
              if (R.current.draft) { setDraft(null); R.current.draft = null; return }
              if (R.current.viewOnly) { setViewOnly(false); return }
              return
            }
            if (e.key === 'Tab') {
              e.preventDefault()
              toggleViewOnly()
              return
            }
            if (R.current.viewOnly) return
            if (mod && key === 'z') {
              e.preventDefault()
              if (e.shiftKey) redo(); else undo()
              return
            }
            if (mod && key === 'y') {
              e.preventDefault(); redo(); return
            }
            if (mod && key === 'd') {
              e.preventDefault()
              if (e.shiftKey) duplicateSelectedExact(); else duplicateSelected()
              return
            }
            if (mod && key === 'c') { e.preventDefault(); copySelected(); return }
            if (mod && key === 'x') { e.preventDefault(); cutSelected(); return }
            if (mod && key === 'v') { e.preventDefault(); pasteClipboard(); return }
            if (e.key === 'Enter') {
              if (R.current.draft) { finishDraft(R.current.draft); return }
              if (e.shiftKey) {
                const sc = R.current.scopeId || ''
                if (sc !== '') {
                  e.preventDefault()
                  const par = (R.current.board?.annotations ?? []).find(a => a.id === sc)
                  enterScope(par?.parentId || '')
                }
                return
              }
              const selNow = (R.current.board?.annotations ?? []).find(a => a.id === R.current.selectedId)
              if (selNow && isAreaShape(selNow.shape)) { e.preventDefault(); enterScope(selNow.id); return }
              return
            }
            if (e.altKey && e.key === 'ArrowLeft') {
              e.preventDefault()
              const sc = R.current.scopeId || ''
              if (sc !== '') {
                const par = (R.current.board?.annotations ?? []).find(a => a.id === sc)
                enterScope(par?.parentId || '')
              }
              return
            }
            if (!mod && !e.altKey && key === 't') {
              e.preventDefault()
              if ((R.current.board?.timelines ?? []).length > 0) setTimelineCollapsed(v => !v)
              return
            }
            if ((e.key === 'Delete' || e.key === 'Backspace') && R.current.selectedLinkId) {
              e.preventDefault()
              deleteSelectedLink()
              return
            }
            if ((e.key === 'Delete' || e.key === 'Backspace') && R.current.selectedId) {
              e.preventDefault()
              deleteAnnotation(R.current.selectedId)
              return
            }
            if (!mod && !e.altKey) {
              if (e.key === '1') { setLinkSourceId(''); setLinkPick(null); setTool('select') }
              if (e.key === '2') { setLinkSourceId(''); setLinkPick(null); setTool('point') }
              if (e.key === '3') { setLinkSourceId(''); setLinkPick(null); setTool('line') }
              if (e.key === '4') { setLinkSourceId(''); setLinkPick(null); setTool('rect') }
              if (e.key === '5') { setLinkSourceId(''); setLinkPick(null); setTool('ellipse') }
              if (e.key === '6') { setLinkSourceId(''); setLinkPick(null); setTool('polygon') }
              if (e.key === '7') { setLinkSourceId(''); setLinkPick(null); setTool('polyline') }
              if (e.key === '8') { setLinkSourceId(''); setLinkPick(null); setTool('link') }
            }
          }
          const onKeyUp = (e) => {
            if (e.code === 'Space') { keyRef.current.space = false; setSpaceDown(false) }
          }
          const onBlurWindow = () => { keyRef.current.space = false; setSpaceDown(false) }
          window.addEventListener('keydown', onKey)
          window.addEventListener('keyup', onKeyUp)
          window.addEventListener('blur', onBlurWindow)
          return () => {
            window.removeEventListener('keydown', onKey)
            window.removeEventListener('keyup', onKeyUp)
            window.removeEventListener('blur', onBlurWindow)
          }
        }, [copySelected, cutSelected, deleteAnnotation, deleteSelectedLink, duplicateSelected, duplicateSelectedExact, enterScope, finishDraft, pasteClipboard, redo, saveNow, setSelectedId, setSelectedLinkId, toastNow, toggleViewOnly, undo])

        const onCanvasContextMenu = useCallback((e) => {
          const b = R.current.board
          if (!b) return
          e.preventDefault()
          const st = R.current
          if (st.viewOnly) return
          if (st.draft) return
          const p = screenToWorld(e.clientX, e.clientY)
          const tol = 10 / st.view.scale
          const scope = st.scopeId || ''
          const hidden = new Set((b.layers ?? []).filter(l => l.visible === false).map(l => l.id))
          const visible = b.annotations.filter(a => (a.parentId || '') === scope && !hidden.has(a.layer)).slice().reverse()
          const wrap = wrapRef.current
          const rect = wrap ? wrap.getBoundingClientRect() : canvasRef.current.getBoundingClientRect()
          let menu = null
          // selected physical link's bend point?
          const selLinkNow = (b.links ?? []).find(l => l.id === st.selectedLinkId)
          if (selLinkNow && selLinkNow.physical !== false && Array.isArray(selLinkNow.waypoints)) {
            for (let i = 0; i < selLinkNow.waypoints.length; i += 1) {
              const w = selLinkNow.waypoints[i]
              if (Math.hypot(p.x - w.x, p.y - w.y) <= Math.max(tol, 11 / st.view.scale)) {
                menu = { kind: 'linkWaypoint', linkId: selLinkNow.id, index: i }
                break
              }
            }
          }
          if (menu === null) {
            const allowedIds = new Set(visible.map(a => a.id))
            if (scope !== '') allowedIds.add(scope)
            const seg = linkSegmentHit(b, p, tol * 0.95, allowedIds)
            if (seg) menu = { kind: 'linkSegment', linkId: seg.link.id, segmentIndex: seg.segmentIndex, wx: round2(p.x), wy: round2(p.y) }
          }
          if (menu === null) {
            let hit = null
            for (const ann of visible) {
              if (hitShape(ann.shape, p.x, p.y, tol).hit) { hit = ann; break }
            }
            if (hit === null) {
              for (const ann of visible) {
                if (hitShape(ann.shape, p.x, p.y, tol).inside) { hit = ann; break }
              }
            }
            if (hit) menu = { kind: 'annotation', annId: hit.id }
          }
          if (menu === null) menu = { kind: 'canvas', wx: round2(p.x), wy: round2(p.y) }
          menu.x = Math.max(4, Math.min(e.clientX - rect.left, Math.max(4, rect.width - 240)))
          menu.y = Math.max(4, Math.min(e.clientY - rect.top, Math.max(4, rect.height - 230)))
          setContextMenu(menu)
        }, [screenToWorld])

        const onCanvasDoubleClick = useCallback((e) => {
          const b = R.current.board
          if (!b || R.current.draft) return
          if (!R.current.viewOnly && R.current.tool !== 'select') return
          const p = screenToWorld(e.clientX, e.clientY)
          const tol = 8 / R.current.view.scale
          const scope = R.current.scopeId || ''
          const hidden = new Set((b.layers ?? []).filter(l => l.visible === false).map(l => l.id))
          const list = b.annotations.filter(a => (a.parentId || '') === scope && !hidden.has(a.layer) && isAreaShape(a.shape)).slice().reverse()
          for (const ann of list) {
            const r = hitShape(ann.shape, p.x, p.y, tol)
            if (r.hit || r.inside) { enterScope(ann.id); return }
          }
        }, [enterScope, screenToWorld])

        const onWheel = useCallback((e) => {
          if (!R.current.board) return
          e.preventDefault()
          const canvas = canvasRef.current
          if (!canvas) return
          const rect = canvas.getBoundingClientRect()
          const sx = e.clientX - rect.left
          const sy = e.clientY - rect.top
          const st = R.current
          const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12
          const oldScale = st.view.scale
          const newScale = clampNum(oldScale * factor, 0.02, 16)
          const wx = (sx - st.view.tx) / oldScale
          const wy = (sy - st.view.ty) / oldScale
          const vw = Math.max(1, canvas.clientWidth)
          const vh = Math.max(1, canvas.clientHeight)
          const next = clampViewToContent({ scale: newScale, tx: sx - wx * newScale, ty: sy - wy * newScale }, st.board, vw, vh)
          setView(next)
        }, [])

        useEffect(() => {
          const canvas = canvasRef.current
          if (!canvas) return undefined
          // non-passive wheel listener
          const handler = (e) => onWheel(e)
          canvas.addEventListener('wheel', handler, { passive: false })
          return () => canvas.removeEventListener('wheel', handler)
        }, [board === null, onWheel])

        // ── project management ──
        const createProject = useCallback(async () => {
          const id = newForm.id.trim()
          const title = newForm.title.trim() || id
          if (id === '') { setLoadError(t('createFailed', { message: t('fieldId') })); return }
          setBusy(true)
          setLoadError('')
          try {
            const data = await postJson('projects/create', {
              project: id, title, description: newForm.description,
              extension: newForm.extension, width: Number(newForm.width) || 1280, height: Number(newForm.height) || 720,
            })
            let payload = data
            if (newBgFile !== null) {
              try {
                const dataUrl = await readFileAsDataUrl(newBgFile)
                payload = await postJson('background', { project: id, filename: newBgFile.name, dataUrl, fitCanvas: true })
              } catch (bgErr) {
                toastNow(t('bgFailed', { message: bgErr instanceof Error ? bgErr.message : String(bgErr) }))
              }
            }
            applyBoardPayload(payload)
            setNewOpen(false)
            setNewBgFile(null)
            if (newBgInputRef.current) newBgInputRef.current.value = ''
            setNewForm({ id: '', title: '', description: '', extension: 'generic', width: 1280, height: 720, bgName: '' })
            await loadProjects()
            setBusy(false)
            toastNow(t('created'))
          } catch (error) {
            setLoadError(t('createFailed', { message: error instanceof Error ? error.message : String(error) }))
            setBusy(false)
          }
        }, [newForm, newBgFile, applyBoardPayload, loadProjects, toastNow, t])

        const uploadBackground = useCallback(async (file) => {
          if (!file || !R.current.board) return
          setBusy(true)
          try {
            await flushSave()
            const dataUrl = await readFileAsDataUrl(file)
            const keepCanvas = (R.current.board.annotations?.length ?? 0) > 0
            const data = await postJson('background', { project: R.current.project, filename: file.name, dataUrl, fitCanvas: !keepCanvas })
            const rb = data.board
            const prev = R.current.board
            if (prev && rb) {
              const merged = {
                ...prev,
                canvas: {
                  ...prev.canvas,
                  width: rb.canvas.width,
                  height: rb.canvas.height,
                  background: rb.canvas.background,
                },
                meta: { ...(prev.meta ?? {}), revision: rb.meta?.revision ?? prev.meta?.revision ?? 0, updatedAt: rb.meta?.updatedAt ?? prev.meta?.updatedAt },
              }
              R.current.board = merged
              setBoard(merged)
              if (!keepCanvas) {
                const el = wrapRef.current
                setView(fitView(merged, el ? { w: el.clientWidth, h: el.clientHeight } : R.current.canvasSize))
              }
            }
            setBgNonce(v => v + 1)
            toastNow(keepCanvas ? t('toastBgKeepCanvas') : t('toastBgSet'))
            await loadProjects()
          } catch (error) {
            toastNow(t('bgFailed', { message: error instanceof Error ? error.message : String(error) }))
          }
          setBusy(false)
        }, [fitView, flushSave, loadProjects, toastNow, t])

        const forceSave = useCallback(async () => {
          const b = R.current.board
          const p = R.current.project
          if (!b || p === '') return
          try {
            const data = await postJson('board/save', { project: p, board: b, force: true })
            const updated = { ...R.current.board, meta: { ...(R.current.board.meta ?? {}), revision: data.revision, updatedAt: data.savedAt ?? nowIso() } }
            R.current.board = updated
            setBoard(updated)
            setConflict(null)
            setStatus({ kind: 'saved', text: t('saved') })
            toastNow(t('toastSaved'))
          } catch (error) {
            toastNow(t('saveFailed', { message: error instanceof Error ? error.message : String(error) }))
          }
        }, [toastNow, t])

        const doExport = useCallback(async (format) => {
          const p = R.current.project
          if (p === '') return
          try {
            await flushSave()
            const data = await postJson('export', { project: p, format })
            toastNow(t('exported', { path: data.file ?? data.relPath }))
          } catch (error) {
            toastNow(t('exportFailed', { message: error instanceof Error ? error.message : String(error) }))
          }
        }, [flushSave, toastNow, t])

        const setBgOption = useCallback((patch) => {
          commitBoard((b) => { b.canvas.background = { ...b.canvas.background, ...patch } }, { undoable: false })
        }, [commitBoard])

        const readFileAsDataUrl = (file) => new Promise((resolve, reject) => {
          const fr = new FileReader()
          fr.onload = () => resolve(String(fr.result))
          fr.onerror = () => reject(new Error('读取文件失败'))
          fr.readAsDataURL(file)
        })

        const doExportBundle = useCallback(async () => {
          const p = R.current.project
          if (p === '') return
          try {
            await flushSave()
            const res = await fetch(`${ROUTE}/bundle/export?project=${encodeURIComponent(p)}`, { credentials: 'same-origin', cache: 'no-store' })
            if (!res.ok) {
              let msg = `HTTP ${res.status}`
              try { const data = await res.json(); msg = data?.error ?? msg } catch { /* ignore */ }
              throw new Error(msg)
            }
            const blob = await res.blob()
            const cd = res.headers.get('content-disposition') ?? ''
            const m = /filename\*=UTF-8''([^;]+)/i.exec(cd) || /filename="([^"]+)"/i.exec(cd)
            const name = m ? decodeURIComponent(m[1]) : `${p}-bundle.zip`
            const url = URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = name
            document.body.appendChild(a)
            a.click()
            a.remove()
            setTimeout(() => URL.revokeObjectURL(url), 5000)
            toastNow(t('zipExported', { name }))
          } catch (error) {
            toastNow(t('exportFailed', { message: error instanceof Error ? error.message : String(error) }))
          }
        }, [flushSave, toastNow, t])

        const doImportBundle = useCallback(async (file) => {
          if (!file) return
          setBusy(true)
          setLoadError('')
          try {
            const dataUrl = await readFileAsDataUrl(file)
            const data = await postJson('bundle/import', { filename: file.name, dataUrl })
            toastNow(t('imported', { id: data.project }))
            await loadProjects()
            await openProject(data.project)
          } catch (error) {
            const msg = error instanceof Error ? error.message : String(error)
            setLoadError(t('importFailed', { message: msg }))
            toastNow(t('importFailed', { message: msg }))
          }
          setBusy(false)
        }, [loadProjects, openProject, t, toastNow])

        const newProjectIdFromTitle = (title) => {
          const base = title.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9_\-\u4e00-\u9fa5]/g, '').slice(0, 48)
          return base
        }

        // selection / annotation list helpers
        const allAnnotations = board?.annotations ?? []
        const scopeAnnotations = allAnnotations.filter(a => (a.parentId || '') === scopeId)
        const scopeParent = scopeId !== '' ? (allAnnotations.find(a => a.id === scopeId) ?? null) : null
        const scopeChain = []
        {
          let cur = scopeParent
          let guard = 0
          while (cur && guard < 40) {
            scopeChain.unshift(cur)
            cur = cur.parentId ? (allAnnotations.find(a => a.id === cur.parentId) ?? null) : null
            guard += 1
          }
        }
        const selectedAnn = scopeAnnotations.find(a => a.id === selectedId) ?? null
        const selectedCat = selectedAnn ? catById(selectedAnn.category) : null
        const annotations = scopeAnnotations
        const selectedLink = (board?.links ?? []).find(l => l.id === selectedLinkId) ?? null
        const selectedLinkFrom = selectedLink ? allAnnotations.find(a => a.id === selectedLink.from) ?? null : null
        const selectedLinkTo = selectedLink ? allAnnotations.find(a => a.id === selectedLink.to) ?? null : null
        const selectedChildCount = selectedAnn ? allAnnotations.filter(a => a.parentId === selectedAnn.id).length : 0
        const selectedDescendantIds = selectedAnn ? descendantsOf(board, selectedAnn.id) : new Set()
        const parentOptions = selectedAnn ? allAnnotations.filter(a => a.id !== selectedAnn.id && !selectedDescendantIds.has(a.id) && isAreaShape(a.shape)) : []
        const filteredAnnotations = annotations.filter(a => {
          if (filterCategory !== '' && a.category !== filterCategory) return false
          if (search.trim() !== '') {
            const q = search.trim().toLowerCase().replace(/^#/, '')
            const cat = catById(a.category)
            const hay = [a.title, a.id, annotationCode(a), a.description, a.category, cat?.name ?? '', ...(a.tags ?? []), JSON.stringify(a.props ?? {})].join(' ').toLowerCase()
            if (!hay.includes(q)) return false
          }
          return true
        })
        const catCounts = {}
        for (const a of annotations) catCounts[a.category] = (catCounts[a.category] ?? 0) + 1
        const allTimelineViews = timelineViewOf(board)
        const timelineViews = allTimelineViews
        const activeTimelineId = timelineId !== '' && timelineViews.some(v => v.id === timelineId) ? timelineId : (timelineViews[0]?.id ?? '')
        const activeTimeline = timelineViews.find(v => v.id === activeTimelineId) ?? null

        // ── render: project list ──
        if (board === null) {
          return h('div', { className: 'pan-page', ref: pageRef },
            h('style', null, CSS_TEXT),
            h('div', { className: 'pan-top' },
              h('div', { className: 'pan-brand' },
                h('div', { className: 'pan-brand-title' }, t('pageTitle')),
                h('div', { className: 'pan-brand-sub' }, t('subtitle')),
              ),
              h('div', { className: 'pan-spacer' }),
              h('button', { className: 'pan-btn', onClick: () => { void loadProjects() }, disabled: loadingProjects }, t('refresh')),
              h('button', { className: 'pan-btn', onClick: () => bundleInputRef.current?.click(), disabled: busy, title: t('importZipHint') }, busy ? t('importing') : t('importZip')),
              h('input', { ref: bundleInputRef, type: 'file', accept: '.zip,application/zip', className: 'pan-hidden', onChange: (e) => { const f = e.target.files?.[0]; if (f) void doImportBundle(f); e.target.value = '' } }),
              h('button', { className: 'pan-btn primary', onClick: () => setNewOpen(v => !v) }, t('newBoard')),
            ),
            h('div', { className: 'pan-projects' },
              h('div', { className: 'pan-row', style: { justifyContent: 'space-between' } },
                h('h2', null, t('projectsTitle')),
                rootDir ? h('span', { className: 'pan-hint' }, t('statusRoot', { dir: rootDir })) : null,
              ),
              loadError !== '' ? h('div', { className: 'pan-row' },
                h('span', { className: 'pan-err' }, loadError),
                h('button', { className: 'pan-btn', onClick: () => { void loadProjects() } }, t('retry')),
              ) : null,
              loadingProjects && projects === null ? h('div', { className: 'pan-empty' }, t('loading')) : null,
              newOpen ? h('div', { className: 'pan-form', style: { marginTop: '10px' } },
                h('h3', null, t('newBoard')),
                h('div', { className: 'pan-grid2' },
                  h(Field, { label: t('fieldId') }, h('input', { className: 'pan-input', value: newForm.id, placeholder: 'my-map', onChange: (e) => {
                    const v = e.target.value
                    setNewForm(f => ({ ...f, id: v }))
                  } })),
                  h(Field, { label: t('fieldTitle') }, h('input', { className: 'pan-input', value: newForm.title, placeholder: t('fieldTitle'), onChange: (e) => {
                    const v = e.target.value
                    setNewForm(f => ({ ...f, title: v, id: f.id !== '' && f.id !== newProjectIdFromTitle(f.title) ? f.id : newProjectIdFromTitle(v) }))
                  } })),
                ),
                h(Field, { label: t('fieldDesc') }, h('input', { className: 'pan-input', value: newForm.description, onChange: (e) => setNewForm(f => ({ ...f, description: e.target.value })) })),
                h('div', { className: 'pan-grid2' },
                  h(Field, { label: t('fieldExtension') }, h('select', { className: 'pan-select', value: newForm.extension, onChange: (e) => setNewForm(f => ({ ...f, extension: e.target.value })) },
                    (extensions.length > 0 ? extensions : [{ id: 'generic', name: '通用平面标注', base: true }]).map(ex =>
                      h('option', { key: ex.id, value: ex.id }, ex.base ? `${ex.name}（基础模板）` : `${ex.name}（模板 ${ex.id}）`),
                    ),
                  )),
                  h(Field, { label: t('fieldBg') }, h('div', { className: 'pan-row' },
                    h('button', { className: 'pan-btn', type: 'button', onClick: () => newBgInputRef.current?.click() }, newBgFile ? newBgFile.name : t('pickImage')),
                    h('input', { ref: newBgInputRef, type: 'file', accept: 'image/*', className: 'pan-hidden', onChange: (e) => { const f = e.target.files?.[0] ?? null; setNewBgFile(f); setNewForm(fm => ({ ...fm, bgName: f ? f.name : '' })) } }),
                  )),
                ),
                h('div', { className: 'pan-grid2' },
                  h(Field, { label: t('fieldWidth') }, h('input', { className: 'pan-input', type: 'number', value: newForm.width, onChange: (e) => setNewForm(f => ({ ...f, width: Number(e.target.value) || 1280 })) })),
                  h(Field, { label: t('fieldHeight') }, h('input', { className: 'pan-input', type: 'number', value: newForm.height, onChange: (e) => setNewForm(f => ({ ...f, height: Number(e.target.value) || 720 })) })),
                ),
                h('div', { className: 'pan-row' },
                  h('button', { className: 'pan-btn primary', onClick: () => { void createProject() }, disabled: busy }, t('create')),
                  h('button', { className: 'pan-btn', onClick: () => { setNewOpen(false); setNewBgFile(null); if (newBgInputRef.current) newBgInputRef.current.value = '' } }, t('cancel')),
                ),
              ) : null,
              projects === null ? null : projects.length === 0 ? h('div', { className: 'pan-empty' }, t('noProjects')) : h('div', { className: 'pan-cards' },
                projects.map(p => h('button', { key: p.id, className: 'pan-card', onClick: () => { void openProject(p.id) } },
                  h('div', { className: 'pan-card-title' }, p.title || p.id),
                  h('div', { className: 'pan-card-meta' }, `${p.id} · ${t('canvasPx', { w: p.canvas.width, h: p.canvas.height })} · ${p.annotationCount} ${t('items')} · ${p.extension}${p.hasBackground ? ' · 背景图' : ''}`),
                  p.updatedAt ? h('div', { className: 'pan-card-meta' }, p.updatedAt) : null,
                )),
              ),
              toast ? h('div', { className: 'pan-toast' }, toast) : null,
            ),
          )
        }

        // ── render: editor ──
        const extInfo = ext
        const grid = ext?.grid ?? { cellWidth: 16, cellHeight: 16, originX: 0, originY: 0 }
        const bg = board.canvas.background
        const toolButtons = [
          ['select', t('toolSelect'), 'V', '1'],
          ['point', t('toolPoint'), '●', '2'],
          ['line', t('toolLine'), '→', '3'],
          ['rect', t('toolRect'), '▭', '4'],
          ['ellipse', t('toolEllipse'), '◯', '5'],
          ['polygon', t('toolPolygon'), '⬠', '6'],
          ['polyline', t('toolPolyline'), '⇢', '7'],
          ['link', t('toolLink'), '⇗', '8'],
          ['freehand', t('toolFreehand'), '~', ''],
        ]
        const layerLabel = (id) => board.layers.find(l => l.id === id)?.name ?? id
        const selectedLocked = selectedAnn ? isLayerLocked(selectedAnn.layer) : false
        // scroll metrics for the viewport sliders (world * scale vs visible canvas)
        const sViewW = Math.max(1, canvasSize.w)
        const sViewH = Math.max(1, canvasSize.h)
        const sContentW = Math.max(1, board.canvas.width * view.scale)
        const sContentH = Math.max(1, board.canvas.height * view.scale)
        const sOverflowX = sContentW - sViewW
        const sOverflowY = sContentH - sViewH
        const sRatioX = sOverflowX > 1 ? clampNum(-view.tx / sOverflowX, 0, 1) : 0
        const sRatioY = sOverflowY > 1 ? clampNum(-view.ty / sOverflowY, 0, 1) : 0
        const sThumbW = sOverflowX > 1 ? clampNum((sViewW / sContentW) * 100, 6, 100) : 100
        const sThumbH = sOverflowY > 1 ? clampNum((sViewH / sContentH) * 100, 6, 100) : 100
        const sThumbLeft = sRatioX * (100 - sThumbW)
        const sThumbTop = sRatioY * (100 - sThumbH)
        const updateGeometry = (shape, keyPath, val) => {
          updateSelected((ann) => {
            const s = ann.shape
            if (keyPath[0] === 'point') {
              const idx = keyPath[1]
              const pts = s.points.map((p, i) => (i === idx ? [keyPath[2] === 'x' ? round2(val) : p[0], keyPath[2] === 'y' ? round2(val) : p[1]] : p))
              ann.shape = { ...s, points: pts }
            } else {
              const key = keyPath[0]
              const minOne = ['w', 'h', 'rx', 'ry'].includes(key)
              ann.shape = { ...s, [key]: round2(minOne ? Math.max(1, val) : val) }
            }
          })
        }
        const renderGeom = () => {
          if (!selectedAnn) return null
          const s = selectedAnn.shape
          const num = (key, label) => h(Field, { key, label }, h(NumInput, { value: s[key], onFocus: () => pushUndoPoint(), onChange: (v) => updateGeometry(s, [key], v) }))
          if (s.kind === 'point') {
            return h('div', { className: 'pan-grid2' }, num('x', 'x'), num('y', 'y'))
          }
          if (s.kind === 'line') {
            return h('div', null,
              h('div', { className: 'pan-grid2' }, num('x1', 'x1'), num('y1', 'y1')),
              h('div', { className: 'pan-grid2' }, num('x2', 'x2'), num('y2', 'y2')),
              h('label', { className: 'pan-row', style: { fontSize: '11px', color: 'var(--dsw-alias-label-secondary)' } },
                h('input', { type: 'checkbox', checked: s.arrow === true, onChange: (e) => updateSelected((ann) => { ann.shape = { ...ann.shape, arrow: e.target.checked } }) }),
                t('arrow')),
            )
          }
          if (s.kind === 'rect') {
            return h('div', { className: 'pan-grid2' }, num('x', 'x'), num('y', 'y'), num('w', 'w'), num('h', 'h'))
          }
          if (s.kind === 'ellipse') {
            return h('div', { className: 'pan-grid2' }, num('cx', 'cx'), num('cy', 'cy'), num('rx', 'rx'), num('ry', 'ry'))
          }
          const pts = s.points ?? []
          return h('div', { style: { maxHeight: '150px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '3px' } },
            pts.map((p, i) => h('div', { key: i, className: 'pan-geo-row' },
              h('span', null, `#${i + 1}`),
              h(NumInput, { value: p[0], onChange: (v) => updateGeometry(s, ['point', i, 'x'], v) }),
              h(NumInput, { value: p[1], onChange: (v) => updateGeometry(s, ['point', i, 'y'], v) }),
            )),
            h('div', { className: 'pan-row', style: { marginTop: '4px' } },
              h('span', { className: 'pan-hint' }, `${pts.length} 点`),
              s.kind === 'polyline' ? h('label', { className: 'pan-row', style: { fontSize: '11px', color: 'var(--dsw-alias-label-secondary)' } },
                h('input', { type: 'checkbox', checked: s.arrow === true, onChange: (e) => updateSelected((ann) => { ann.shape = { ...ann.shape, arrow: e.target.checked } }) }),
                t('arrow')) : null,
            ),
          )
        }

        return h('div', { className: 'pan-page', ref: pageRef },
          h('style', null, CSS_TEXT),
          h('div', { className: 'pan-top' },
            h('div', { className: 'pan-brand' },
              h('div', { className: 'pan-brand-title' }, board.title || board.id),
              h('div', { className: 'pan-brand-sub' }, `${board.id} · ${t('canvasPx', { w: Math.round(board.canvas.width), h: Math.round(board.canvas.height) })} · ${ext?.name ?? extInfo?.id ?? board.extension}`),
            ),
            h('select', { className: 'pan-select', value: project, title: t('projectsTitle'), onChange: (e) => {
              const id = e.target.value
              if (id === '__list__') {
                void (async () => {
                  await flushSave()
                  setBoard(null)
                  setProject('')
                  setSelectedId('')
                  await loadProjects()
                })()
                return
              }
              if (id !== project) void openProject(id)
            } },
              ((projects ?? []).some(p => p.id === project) ? (projects ?? []) : [{ id: project, title: board.title || project }, ...(projects ?? [])]).map(p =>
                h('option', { key: p.id, value: p.id }, p.title ? `${p.title}（${p.id}）` : p.id),
              ),
              h('option', { value: '__list__' }, `↩ ${t('backToBoards')}`),
            ),
            h('button', { className: 'pan-btn', onClick: () => { void openProject(project) }, disabled: busy, title: t('refresh') }, '⟳'),
            h('button', { className: 'pan-btn primary', onClick: () => { if (saveTimerRef.current) { clearTimeout(saveTimerRef.current); saveTimerRef.current = null } void saveNow().then(ok => { if (ok) toastNow(t('toastSaved')) }) }, disabled: busy }, t('save')),
            h('button', { className: `pan-btn${settingsOpen ? ' active' : ''}`, title: t('boardSettings'), onClick: () => setSettingsOpen(v => !v) }, '⚙'),
            h('div', { className: 'pan-tool-sep' }),
            h('button', { className: 'pan-btn', onClick: () => doExport('svg'), title: t('exportSvg') }, 'SVG'),
            h('button', { className: 'pan-btn', onClick: () => doExport('markdown'), title: t('exportMd') }, 'MD'),
            h('button', { className: 'pan-btn', onClick: () => doExport('json'), title: t('exportJson') }, 'JSON'),
            h('button', { className: 'pan-btn', onClick: () => { void doExportBundle() }, title: t('exportZip') }, 'ZIP'),
            h('div', { className: 'pan-status' },
              status.kind === 'error' ? h('span', { className: 'err' }, status.text)
                : status.kind === 'dirty' ? h('span', { className: 'dirty' }, status.text)
                  : status.kind === 'saved' ? h('span', { className: 'ok' }, status.text)
                    : h('span', null, status.text || ''),
            ),
          ),
          conflict ? h('div', { className: 'pan-conflict' },
            h('span', null, t('conflictBanner', { message: conflict.message })),
            h('button', { className: 'pan-btn', onClick: () => { setConflict(null); void openProject(project) } }, t('reloadServer')),
            h('button', { className: 'pan-btn primary', onClick: () => { void forceSave() } }, t('overwriteLocal')),
          ) : null,
          loadError !== '' ? h('div', { className: 'pan-err', style: { padding: '4px 14px' } }, loadError) : null,
          settingsOpen ? h('div', { className: 'pan-settings' },
            h(Field, { label: t('boardTitle') }, h('input', { className: 'pan-input', style: { width: '200px' }, value: board.title ?? '', onChange: (e) => commitBoard((b) => { b.title = e.target.value }, { undoable: false }) })),
            h(Field, { label: t('boardDesc') }, h('input', { className: 'pan-input', style: { width: '280px' }, value: board.description ?? '', onChange: (e) => commitBoard((b) => { b.description = e.target.value }, { undoable: false }) })),
            h(Field, { label: t('boardExtension') }, h('select', { className: 'pan-select', style: { width: '200px' }, value: board.extension ?? '', onChange: (e) => commitBoard((b) => { b.extension = e.target.value }, { undoable: false }) },
              (extensions.length > 0 ? extensions : [{ id: board.extension, name: board.extension }]).map(ex => h('option', { key: ex.id, value: ex.id }, ex.base ? `${ex.name}（基础模板）` : `${ex.name}（${ex.id}）`)),
            )),
            h(Field, { label: t('boardWidth') }, h('input', { className: 'pan-input', style: { width: '90px' }, type: 'number', value: board.canvas.width, onChange: (e) => { const n = Number(e.target.value); if (Number.isFinite(n) && n > 0) commitBoard((b) => { b.canvas.width = round2(n) }, { undoable: false }) } })),
            h(Field, { label: t('boardHeight') }, h('input', { className: 'pan-input', style: { width: '90px' }, type: 'number', value: board.canvas.height, onChange: (e) => { const n = Number(e.target.value); if (Number.isFinite(n) && n > 0) commitBoard((b) => { b.canvas.height = round2(n) }, { undoable: false }) } })),
            h('span', { className: 'pan-hint', style: { paddingBottom: '6px' } }, `${rootDir}/${board.id}/board.json`),
            h('button', { className: 'pan-btn', onClick: () => setSettingsOpen(false) }, t('close')),
            h('div', { style: { display: 'flex', flexDirection: 'column', gap: '5px', flex: '1 1 100%', borderTop: '0.5px solid var(--dsw-alias-border-l1)', paddingTop: '8px', marginTop: '2px' } },
              h('div', { className: 'pan-sec-title', style: { margin: '0' } }, h('span', null, t('refSection'))),
              h('p', { className: 'pan-hint', style: { margin: 0 } }, t('refHint')),
              (board.references ?? []).length === 0
                ? h('p', { className: 'pan-hint', style: { margin: 0 } }, t('refNone'))
                : h('div', { className: 'pan-ref-list' },
                    (board.references ?? []).map(r => h('div', { key: r.id, className: 'pan-ref-row' },
                      h('span', { style: { fontWeight: 600, minWidth: '90px' } }, r.project),
                      h('button', { className: 'pan-btn', style: { height: '22px', padding: '0 6px', fontSize: '11px' }, disabled: r.project === board.id || !(projects ?? []).some(pp => pp.id === r.project), onClick: () => { void openProject(r.project) } }, t('refOpen')),
                      h('button', { className: 'pan-btn danger', style: { height: '22px', padding: '0 6px', fontSize: '11px' }, onClick: () => {
                        commitBoard((b) => { b.references = (b.references ?? []).filter(x => x.id !== r.id) }, { undoable: true })
                        toastNow(t('refRemoved'))
                      } }, t('refDelete')),
                      h('input', { className: 'pan-input', style: { flex: '1 1 240px', height: '24px', fontSize: '11px' }, placeholder: t('refNotePlaceholder'), value: r.note ?? '', onFocus: () => pushUndoPoint(), onChange: (e) => {
                        const val = e.target.value
                        commitBoard((b) => { const rr = (b.references ?? []).find(x => x.id === r.id); if (rr) rr.note = val }, { undoable: false })
                      } }),
                    )),
                  ),
              h('div', { className: 'pan-row', style: { flexWrap: 'wrap' } },
                h('select', { className: 'pan-select', style: { height: '26px', maxWidth: '200px', width: 'auto' }, value: refTarget, onChange: (e) => setRefTarget(e.target.value) },
                  h('option', { value: '' }, t('refTargetNone')),
                  (projects ?? []).filter(pp => pp.id !== board.id && !(board.references ?? []).some(r => r.project === pp.id)).map(pp => h('option', { key: pp.id, value: pp.id }, pp.title ? `${pp.title}（${pp.id}）` : pp.id)),
                ),
                h('input', { className: 'pan-input', style: { flex: '1 1 200px', height: '26px', fontSize: '11px' }, placeholder: t('refNotePlaceholder'), value: refNote, onChange: (e) => setRefNote(e.target.value) }),
                h('button', { className: 'pan-btn', disabled: refTarget === '' || (board.references ?? []).some(r => r.project === refTarget), onClick: () => {
                  if ((board.references ?? []).some(r => r.project === refTarget)) { toastNow(t('refExist')); return }
                  const ref = { id: makeReferenceIdClient(board), project: refTarget, note: refNote.trim(), author: 'manual', createdAt: nowIso(), updatedAt: nowIso() }
                  commitBoard((b) => { b.references = Array.isArray(b.references) ? b.references : []; b.references.push(ref) }, { undoable: true })
                  setRefTarget('')
                  setRefNote('')
                  toastNow(t('refAdded'))
                } }, t('refAdd')),
              ),
            ),
          ) : null,
          h('div', { className: 'pan-main' },
            // ── left panel ──
            h('div', { className: 'pan-left' },
              h('div', { className: 'pan-sec-title' },
                h('span', null, t('categories')),
                h('span', { className: 'pan-chip', title: extInfo?.description ?? '' }, extInfo?.id ?? ''),
              ),
              extInfo?.description ? h('p', { className: 'pan-hint', style: { marginBottom: '2px' } }, extInfo.description) : null,
              h('div', { className: 'pan-cats' },
                extCats.map(cat => h('div', {
                  key: cat.id, className: `pan-cat${activeCategory === cat.id ? ' active' : ''}`, title: `${cat.description ?? ''}\n${t('categoryDefaultHint', { shape: cat.defaultShape })}`,
                  onClick: () => {
                    R.current.draft = null
                    setDraft(null)
                    setLinkSourceId('')
                    setActiveCategory(cat.id)
                    setTool(cat.defaultShape)
                  },
                },
                  h('span', { className: 'pan-cat-swatch', style: { background: cat.color, color: glyphColor(cat.color) } }, cat.glyph ?? '●'),
                  h('span', { className: 'pan-cat-name' }, cat.name),
                  h('span', { className: 'pan-cat-count' }, String(catCounts[cat.id] ?? 0)),
                )),
              ),
              h('div', { className: 'pan-sec-title' }, h('span', null, t('layers'))),
              h('div', { className: 'pan-layers' },
                board.layers.map(layer => h('div', { key: layer.id, className: 'pan-layer' },
                  h('input', { type: 'checkbox', checked: layer.visible !== false, title: t('showHide'), onChange: (e) => commitBoard((b) => { const l = b.layers.find(x => x.id === layer.id); if (l) l.visible = e.target.checked }, { undoable: false }) }),
                  h('input', { type: 'checkbox', checked: layer.locked === true, title: t('lockLayer'), onChange: (e) => commitBoard((b) => { const l = b.layers.find(x => x.id === layer.id); if (l) l.locked = e.target.checked }, { undoable: false }) }),
                  h('span', { className: 'pan-layer-name', title: layer.id }, layer.name),
                )),
                h('div', { className: 'pan-row', style: { marginTop: '4px' } },
                  h('input', { className: 'pan-input', style: { flex: '1 1 auto', height: '24px', fontSize: '11px' }, value: newLayerName, placeholder: t('newLayer'), onChange: (e) => setNewLayerName(e.target.value), onKeyDown: (e) => { if (e.key === 'Enter' && newLayerName.trim() !== '') { const name = newLayerName.trim(); commitBoard((b) => { b.layers.push({ id: `l-${Date.now().toString(36)}`, name, visible: true, locked: false }) }); setNewLayerName('') } } }),
                  h('button', { className: 'pan-btn', style: { height: '24px', padding: '0 7px', fontSize: '11px' }, disabled: newLayerName.trim() === '', onClick: () => { const name = newLayerName.trim(); if (name === '') return; commitBoard((b) => { b.layers.push({ id: `l-${Date.now().toString(36)}`, name, visible: true, locked: false }) }); setNewLayerName('') } }, '+'),
                ),
              ),
              h('div', { className: 'pan-sec-title' }, h('span', null, `${t('annotations')} · ${annotations.length}`)),
              h('input', { className: 'pan-input', style: { height: '26px', fontSize: '11px' }, value: search, placeholder: t('searchPlaceholder'), onChange: (e) => setSearch(e.target.value) }),
              h('select', { className: 'pan-select', style: { height: '26px', fontSize: '11px', maxWidth: '100%' }, value: filterCategory, onChange: (e) => setFilterCategory(e.target.value) },
                h('option', { value: '' }, t('filterAll')),
                extCats.map(c => h('option', { key: c.id, value: c.id }, `${c.name}（${catCounts[c.id] ?? 0}）`)),
              ),
              h('div', { className: 'pan-anno-list pan-list-wrap' },
                filteredAnnotations.length === 0
                  ? h('div', { className: 'pan-empty' }, annotations.length === 0 ? t('emptyList') : '—')
                  : filteredAnnotations.slice().reverse().map(ann => {
                    const cat = catById(ann.category)
                    return h('div', {
                      key: ann.id, className: `pan-anno${selectedId === ann.id ? ' active' : ''}`,
                      onClick: () => { if (R.current.viewOnly) return; setSelectedId(ann.id); setTool('select') },
                      title: ann.description || ann.title,
                    },
                      h('span', { className: 'pan-anno-dot', style: { background: ann.color ?? cat?.color ?? '#64b5f6' } }),
                      h('span', { className: 'pan-anno-title' }, ann.title || cat?.name || ann.category),
                      h('span', { className: 'pan-code', title: `${t('codeCopy')} #${annotationCode(ann)}` }, `#${annotationCode(ann)}`),
                      (() => {
                        const refs = timelineRefsFor(board, ann.id)
                        if (refs.length === 0) return null
                        return h('span', { className: 'pan-chip', style: { padding: '0 4px' }, title: refs.map(r => `${r.title} · ${timeSpanText({ start: r.start, duration: r.duration })}${r.note ? ' — ' + r.note : ''}`).join('\n') }, `⏱${fmtT(refs[0].start)}s`)
                      })(),
                      ann.offset ? h('span', { className: 'pan-chip', style: { padding: '0 4px' }, title: offsetFullText(ann.offset, grid) }, '↗') : null,
                      (board.links ?? []).some(l => l.from === ann.id || l.to === ann.id) ? h('span', { className: 'pan-chip', style: { padding: '0 4px' }, title: t('linksSection') }, '⇗') : null,
                      allAnnotations.some(a => a.parentId === ann.id) ? h('span', { className: 'pan-chip', style: { padding: '0 4px' }, title: t('subRegionSection') }, `▣${allAnnotations.filter(a => a.parentId === ann.id).length}`) : null,
                      h('span', { className: 'pan-anno-cat' }, cat?.glyph ? `${cat.glyph} ${cat.name}` : ann.category),
                    )
                  }),
              ),
            ),
            // ── center: canvas ──
            h('div', { className: 'pan-center' },
              h('div', { className: 'pan-tools' },
                toolButtons.map(([id, label, glyph, key]) => h('button', {
                  key: id, className: `pan-btn${tool === id ? ' active' : ''}`, title: key ? t('keyHint', { key }) : label, disabled: viewOnly,
                  onClick: () => {
                    if (R.current.viewOnly) return
                    R.current.draft = null
                    setDraft(null)
                    setLinkSourceId('')
                    setLinkPick(null)
                    setTool(id)
                  },
                }, h('span', { style: { opacity: 0.85 } }, glyph), label)),
                h('div', { className: 'pan-tool-sep' }),
                h('button', { className: 'pan-btn', onClick: undo, disabled: undoRef.current.length === 0 || viewOnly, title: 'Ctrl+Z' }, '↶'),
                h('button', { className: 'pan-btn', onClick: redo, disabled: redoRef.current.length === 0 || viewOnly, title: 'Ctrl+Y' }, '↷'),
                h('button', { className: `pan-btn${viewOnly ? ' active' : ''}`, title: t('viewModeHint'), onClick: toggleViewOnly }, viewOnly ? `👁 ${t('editMode')}` : `👁 ${t('viewMode')}`),
                h('button', { className: 'pan-btn', title: t('fit'), onClick: () => {
                  const b = R.current.board
                  if (!b) return
                  const el = wrapRef.current
                  const size = el ? { w: el.clientWidth, h: el.clientHeight } : R.current.canvasSize
                  if (scopeId !== '') {
                    const par = b.annotations.find(a => a.id === scopeId)
                    if (par) { setView(fitBoundsToView(shapeBounds(par.shape), size, 42)); return }
                  }
                  setView(fitView(b, size))
                } }, '⤢'),
                h('label', { className: 'pan-row', style: { fontSize: '11px', color: 'var(--dsw-alias-label-secondary)', marginLeft: '4px' } },
                  h('input', { type: 'checkbox', checked: gridSnap, onChange: (e) => setGridSnap(e.target.checked) }), t('snap')),
                h('label', { className: 'pan-row', style: { fontSize: '11px', color: 'var(--dsw-alias-label-secondary)' } },
                  h('input', { type: 'checkbox', checked: showGrid, onChange: (e) => setShowGrid(e.target.checked) }), t('grid')),
                h('label', { className: 'pan-row', style: { fontSize: '11px', color: 'var(--dsw-alias-label-secondary)' }, title: t('bg') },
                  h('input', { type: 'checkbox', checked: bg.visible !== false, onChange: (e) => setBgOption({ visible: e.target.checked }) }), t('bg')),
                h('input', { type: 'range', min: 0, max: 1, step: 0.02, value: bg.opacity ?? 1, style: { width: '68px' }, title: t('opacity'), onChange: (e) => setBgOption({ opacity: Number(e.target.value) }) }),
                h('button', { className: 'pan-btn', onClick: () => fileInputRef.current?.click(), disabled: busy }, t('bgUpload')),
                h('input', { ref: fileInputRef, type: 'file', accept: 'image/*', className: 'pan-hidden', onChange: (e) => { const f = e.target.files?.[0]; if (f) void uploadBackground(f); e.target.value = '' } }),
                h('div', { className: 'pan-spacer' }),
                h('span', { className: 'pan-hint', title: t('shortcutHints') }, viewOnly ? t('viewModeHint') : linkPick ? (linkPick.role === 'source' ? t('linkPickEnd', { title: (board.annotations.find(a => a.id === linkPick.id)?.title) || annotationCode({ id: linkPick.id }) }) : t('linkPickStart', { title: (board.annotations.find(a => a.id === linkPick.id)?.title) || annotationCode({ id: linkPick.id }) })) : tool === 'link' ? (linkSourceId !== '' ? t('linkPickTarget') : t('linkPickSource')) : t('canvasHint')),
              ),
              h('div', { className: 'pan-scope-bar' },
                h('button', { className: `pan-scope-crumb${scopeId === '' ? ' active' : ''}`, onClick: () => enterScope(''), title: t('scopeRootHint') }, t('scopeRoot')),
                scopeChain.map(node => h('span', { key: node.id, style: { display: 'inline-flex', alignItems: 'center', gap: '4px' } },
                  h('span', { className: 'pan-scope-sep' }, '›'),
                  h('button', { className: `pan-scope-crumb${node.id === scopeId ? ' active' : ''}`, onClick: () => enterScope(node.id), title: t('scopeCrumbHint') }, node.title || node.category),
                )),
                h('span', { className: 'pan-hint', style: { marginLeft: '6px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, scopeId === '' ? t('scopeRootHint') : t('scopeHint', { n: annotations.length })),
                scopeId !== '' ? h('div', { className: 'pan-spacer' }) : null,
                scopeId !== '' ? h('button', { className: 'pan-btn', style: { height: '22px', padding: '0 8px', fontSize: '11px' }, onClick: () => enterScope(scopeParent?.parentId || '') }, t('scopeUp')) : null,
              ),
              h('div', { className: `pan-canvas-wrap${sOverflowX > 1 ? ' with-hscroll' : ''}${sOverflowY > 1 ? ' with-vscroll' : ''}${viewOnly ? ' view-only' : ''}`, ref: wrapRef },
                h('canvas', {
                  ref: canvasRef,
                  className: `pan-canvas${tool === 'select' ? ' tool-select' : ''}${spaceDown ? ' space-pan' : ''}`,
                  onPointerDown,
                  onPointerMove,
                  onPointerUp,
                  onPointerCancel,
                  onPointerLeave: () => {
                    cursorPosRef.current = null
                    if (dragRef.current === null && coordRef.current) coordRef.current.textContent = ''
                    if (R.current.linkSourceId !== '') paint()
                  },
                  onContextMenu: onCanvasContextMenu,
                  onDoubleClick: (e) => {
                    // finish polyline / polygon on double click; double-click an area to enter its sub-region (also in view mode)
                    const st = R.current
                    if (st.draft && (st.draft.kind === 'polyline' || st.draft.kind === 'polygon')) {
                      e.preventDefault()
                      finishDraft(st.draft)
                      return
                    }
                    if ((st.viewOnly || st.tool === 'select') && !st.draft) onCanvasDoubleClick(e)
                  },
                }),
                viewOnly ? h('div', { className: 'pan-view-badge' }, t('viewModeBadge')) : null,
                contextMenu ? (() => {
                  const closeMenu = () => setContextMenu(null)
                  const item = (key, label, onClick, opts = {}) => h('button', { key, className: `pan-ctx-item${opts.danger ? ' danger' : ''}`, disabled: opts.disabled === true, onClick: () => { closeMenu(); onClick() } }, label)
                  const items = []
                  let title = ''
                  if (contextMenu.kind === 'annotation') {
                    const ma = board.annotations.find(a => a.id === contextMenu.annId)
                    if (!ma) return null
                    const code = annotationCode(ma)
                    title = `#${code} · ${ma.title || ma.category}`
                    const locked = isLayerLocked(ma.layer)
                    items.push(item('copyCode', `${t('codeCopy')} #${code}`, async () => {
                      const ok = await copyTextToClipboard(`#${code}`)
                      toastNow(ok ? t('codeCopied', { code: `#${code}` }) : t('copyFailed'))
                    }))
                    items.push(item('copyId', t('codeCopyFull'), async () => {
                      const ok = await copyTextToClipboard(ma.id)
                      toastNow(ok ? t('idCopied', { id: ma.id }) : t('copyFailed'))
                    }))
                    if (!locked) {
                      items.push(item('linkSource', t('contextLinkSource'), () => { setLinkPick({ id: ma.id, role: 'source' }); setTool('select') }))
                      items.push(item('linkTarget', t('contextLinkTarget'), () => { setLinkPick({ id: ma.id, role: 'target' }); setTool('select') }))
                    }
                    if (isAreaShape(ma.shape)) items.push(item('enter', t('contextEnterSubregion'), () => enterScope(ma.id)))
                    if (!locked) {
                      const allTls = Array.isArray(R.current.board?.timelines) ? R.current.board.timelines : []
                      const wantTlId = R.current.timelineId || ''
                      const activeTl = allTls.find(x => x.id === wantTlId) ?? allTls[0] ?? null
                      if (activeTl) {
                        const already = (activeTl.items ?? []).some(x => x.annotationId === ma.id)
                        if (activeTl.regionId === ma.id) {
                          items.push(item('addTl', t('timelineRegionSelf'), () => {}, { disabled: true }))
                        } else {
                          const hCtx = activeTl.regionId ? timelineHierarchyClient(R.current.board, activeTl.regionId) : null
                          const internalCtx = !hCtx || !hCtx.ok || hCtx.internalIds.has(ma.id)
                          items.push(item('addTl', internalCtx ? t('contextAddTimeline', { title: activeTl.title || '时间轴' }) : t('contextAddExternalTimeline', { title: activeTl.title || '时间轴' }), () => addToTimeline(activeTl.id, ma.id, !internalCtx), { disabled: already }))
                        }
                      } else {
                        items.push(item('newTl', t('contextNewTimeline'), () => createTimeline(ma.id)))
                      }
                      items.push(item('copy', t('contextCopy'), () => { clipboardRef.current = clone(ma); toastNow(t('toastCopied')) }))
                      items.push(item('cut', t('contextCut'), () => { clipboardRef.current = clone(ma); deleteAnnotation(ma.id); toastNow(t('toastCut')) }))
                      items.push(item('del', t('contextDelete'), () => deleteAnnotation(ma.id), { danger: true }))
                    }
                  } else if (contextMenu.kind === 'linkSegment') {
                    const ml = (board.links ?? []).find(l => l.id === contextMenu.linkId)
                    if (!ml) return null
                    title = `${t('linkSection')} · ${ml.label || t('linkDefaultLabel')}`
                    items.push(item('addWp', t('contextAddWaypoint'), () => {
                      updateLinkById(ml.id, (l) => {
                        const wps = Array.isArray(l.waypoints) ? l.waypoints.slice() : []
                        wps.splice(Math.max(0, Math.min(wps.length, contextMenu.segmentIndex)), 0, { x: contextMenu.wx, y: contextMenu.wy })
                        l.waypoints = wps
                      }, { undoable: true })
                      setSelectedLinkId(ml.id)
                    }))
                    items.push(item('selLink', t('linkSection'), () => setSelectedLinkId(ml.id)))
                    items.push(item('graphOnly', t('linkGraphOnlyTag'), () => updateLinkById(ml.id, (l) => { l.physical = false }, { undoable: true })))
                    items.push(item('delLink', t('delete'), () => { commitBoard((b) => { b.links = (b.links ?? []).filter(l => l.id !== ml.id) }, { undoable: true }); setSelectedLinkId('') }, { danger: true }))
                  } else if (contextMenu.kind === 'linkWaypoint') {
                    const ml = (board.links ?? []).find(l => l.id === contextMenu.linkId)
                    if (!ml) return null
                    title = `${t('linkSection')} · ${ml.label || t('linkDefaultLabel')}`
                    items.push(item('delWp', t('contextRemoveWaypoint'), () => {
                      updateLinkById(ml.id, (l) => { l.waypoints = (l.waypoints ?? []).filter((_, i) => i !== contextMenu.index); if (l.waypoints.length === 0) delete l.waypoints }, { undoable: true })
                    }, { danger: true }))
                    items.push(item('selLink', t('linkSection'), () => setSelectedLinkId(ml.id)))
                  } else if (contextMenu.kind === 'canvas') {
                    if (clipboardRef.current) items.push(item('paste', t('contextPaste'), pasteClipboard))
                  }
                  if (items.length === 0) return null
                  return h('div', { className: 'pan-context-menu', style: { left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }, onContextMenu: (ev) => ev.preventDefault() },
                    title ? h('div', { className: 'pan-ctx-title' }, title) : null,
                    items,
                  )
                })() : null,
                bgState.loading ? h('div', { className: 'pan-bg-msg' }, t('loadingImage')) : null,
                bgState.failed ? h('div', { className: 'pan-bg-msg' }, t('imageFailed')) : null,
                h('div', { className: 'pan-coords', ref: coordRef }),
                h('div', { className: 'pan-zoom' }, `${t('zoom', { n: Math.round(view.scale * 100) })} · ${annotations.length} ${t('items')}`),
                sOverflowX > 1 ? h('div', { className: 'pan-hscroll', ref: hTrackRef, title: t('scrollH'), onPointerDown: (e) => beginScrollDrag(e, 'x') },
                  h('div', { className: 'pan-scroll-thumb', style: { left: `${sThumbLeft}%`, width: `${sThumbW}%` } }),
                ) : null,
                sOverflowY > 1 ? h('div', { className: 'pan-vscroll', ref: vTrackRef, onPointerDown: (e) => beginScrollDrag(e, 'y') },
                  h('div', { className: 'pan-scroll-thumb', style: { top: `${sThumbTop}%`, height: `${sThumbH}%` } }),
                ) : null,
              ),
              (() => {
                const views = timelineViews
                const createBtn = h('button', { className: 'pan-btn', style: { height: '24px', padding: '0 8px', fontSize: '11px' }, onClick: () => createTimeline(selectedAnn ? selectedAnn.id : '') }, t('timelineNew'))
                if (views.length === 0) return h('div', { className: 'pan-timeline-empty' }, createBtn, ' ', t('timelineEmpty'))
                const view = activeTimeline ?? views[0]
                const tObj = (board.timelines ?? []).find(x => x.id === view.id)
                const span = timelineDragRef.current ? Math.max(8, timelineDragRef.current.span) : Math.max(8, Math.ceil((view.end + 1) * 2) / 2)
                const step = span <= 12 ? 1 : span <= 30 ? 2 : span <= 60 ? 5 : 10
                const ticks = []
                for (let sv = 0; sv <= span + 0.001; sv += step) ticks.push(sv)
                const pct = (sec) => `${Math.max(0, Math.min(100, (sec / span) * 100))}%`
                const areaAnns = board.annotations.filter(a => isAreaShape(a.shape))
                const hier = tObj?.regionId ? timelineHierarchyClient(board, tObj.regionId) : null
                const internalSet = hier && hier.ok ? hier.internalIds : null
                const selAnnId = selectedAnn ? selectedAnn.id : ''
                const selIsRegion = selAnnId !== '' && tObj?.regionId === selAnnId
                const selIsInternal = internalSet ? internalSet.has(selAnnId) : true
                const selAlready = selAnnId !== '' && view.timed.some(x => x.id === selAnnId)
                const selNeedsExternal = !!(internalSet && selAnnId !== '' && !selIsInternal)
                const canAddSelected = selAnnId !== '' && !selAlready && !selIsRegion && (!selNeedsExternal || timelineExternalMode)
                return h('div', { className: 'pan-timeline' },
                  h('div', { className: 'pan-timeline-head' },
                    h('span', { className: 'pan-sec-title', style: { margin: 0 } }, t('timelinePanel')),
                    h('select', { className: 'pan-select', style: { height: '24px', fontSize: '11px', maxWidth: '220px', width: 'auto' }, value: view.id, onChange: (e) => {
                      const rid = e.target.value
                      if (rid === '__new__') { createTimeline(selectedAnn ? selectedAnn.id : ''); return }
                      setTimelineId(rid)
                      setTimelineCollapsed(false)
                      setTimelinePickPath([])
                      setTimelinePickQuery('')
                      setTimelineExternalMode(false)
                    } },
                      views.map(v => h('option', { key: v.id, value: v.id }, `⏱ ${v.title}（${v.count}）`)),
                      h('option', { value: '__new__' }, t('timelineNew')),
                    ),
                    h('input', { className: 'pan-input', style: { height: '24px', width: '130px', fontSize: '11px' }, placeholder: t('timelineTitlePlaceholder'), value: tObj?.title ?? view.title, onFocus: () => pushUndoPoint(), onChange: (e) => updateTimelineMeta(view.id, { title: e.target.value }) }),
                    h('input', { className: 'pan-input', style: { height: '24px', width: '170px', fontSize: '11px' }, placeholder: t('timelineDescPlaceholder'), value: tObj?.description ?? '', onFocus: () => pushUndoPoint(), onChange: (e) => updateTimelineMeta(view.id, { description: e.target.value }) }),
                    h('select', { className: 'pan-select', style: { height: '24px', fontSize: '11px', maxWidth: '190px', width: 'auto' }, title: t('timelineRegionLink'), value: tObj?.regionId ?? '', onChange: (e) => {
                      updateTimelineMeta(view.id, { regionId: e.target.value === '' ? '' : e.target.value }, { undoable: true })
                      setTimelinePickPath([])
                      setTimelinePickQuery('')
                      setTimelineExternalMode(false)
                    } },
                      h('option', { value: '' }, t('timelineRegionNone')),
                      areaAnns.filter(a => a.id === tObj?.regionId || !view.timed.some(x => x.id === a.id)).map(a => h('option', { key: a.id, value: a.id }, `${a.title || a.category}（#${annotationCode(a)}）`)),
                    ),
                    h('button', { className: 'pan-btn', style: { height: '24px', padding: '0 8px', fontSize: '11px' }, disabled: !canAddSelected, title: selAnnId === '' ? t('timelineAddSelectedHint') : (selIsRegion ? t('timelineRegionSelf') : (selNeedsExternal && !timelineExternalMode ? t('timelineExternalRequired') : t('timelineAddSelectedHint'))), onClick: () => { if (canAddSelected) addToTimeline(view.id, selAnnId, selNeedsExternal) } }, selNeedsExternal && timelineExternalMode ? t('timelineAddSelectedExternal') : t('timelineAddSelected')),
                    tObj?.regionId ? h('label', { className: 'pan-row', style: { fontSize: '11px', color: timelineExternalMode ? '#ffd166' : 'var(--dsw-alias-label-secondary)' }, title: t('timelineExternalModeHint') },
                      h('input', { type: 'checkbox', checked: timelineExternalMode, onChange: (e) => { setTimelineExternalMode(e.target.checked); setTimelinePickQuery('') } }),
                      t('timelineExternalMode'),
                    ) : null,
                    h('span', { className: 'pan-hint' }, t('timelineTotal', { n: fmtT(view.end) })),
                    h('button', { className: 'pan-btn', style: { height: '24px', padding: '0 8px', fontSize: '11px' }, title: t('timelineAutoHint'), onClick: () => autoScheduleTimeline(view) }, t('timelineAuto')),
                    h('button', { className: 'pan-btn danger', style: { height: '24px', padding: '0 8px', fontSize: '11px' }, onClick: () => deleteTimeline(view.id) }, t('timelineDelete')),
                    h('div', { className: 'pan-spacer' }),
                    h('span', { className: 'pan-hint' }, t('timelineDragHint')),
                    h('button', { className: 'pan-btn', style: { height: '24px', padding: '0 8px', fontSize: '11px' }, onClick: () => setTimelineCollapsed(v => !v) }, timelineCollapsed ? t('timelineExpand') : t('timelineCollapse')),
                  ),
                  timelineCollapsed ? null : h('div', { className: 'pan-timeline-body', ref: timelineBodyRef },
                    h('div', { className: 'pan-timeline-ruler' },
                      ticks.map(tk => h('span', { key: tk, className: 'pan-timeline-tick', style: { left: pct(tk) } }, `${fmtT(tk)}s`)),
                    ),
                    h('div', { className: 'pan-timeline-track' },
                      view.timed.map(ann => {
                        const left = (ann.start / span) * 100
                        const width = Math.max(1.5, (ann.duration / span) * 100)
                        const isSel = ann.id === selectedId
                        return h('div', {
                          key: ann.itemId, className: `pan-bar${isSel ? ' active' : ''}`,
                          title: `${ann.external ? `[${t('timelineExternalTag')}] ` : ''}${ann.title} · ${timeSpanText({ start: ann.start, duration: ann.duration })}${ann.timelineNote ? ` · ${ann.timelineNote}` : ''} · ${t('timelineDragHint')}`,
                          style: { left: `${left}%`, width: `${width}%`, background: ann.color || '#64b5f6' },
                          onPointerDown: (e) => startTimelineDrag(e, view, span, ann.itemId, 'move'),
                        },
                          h('span', { className: 'pan-bar-label' }, `${ann.external ? '↗ ' : ''}${ann.title || ann.category}${ann.timelineNote ? ` · ${ann.timelineNote}` : ''}`),
                          h('span', { className: 'pan-bar-handle', onPointerDown: (e) => startTimelineDrag(e, view, span, ann.itemId, 'resize') }),
                        )
                      }),
                      view.timed.length === 0 ? h('span', { className: 'pan-timeline-empty-hint' }, t('timelineNoItems')) : null,
                    ),
                    hier && hier.ok ? (() => {
                      const validPath = timelinePickPath.filter(id => hier.byId.has(id) && hier.internalIds.has(id))
                      let curContainer = validPath.length > 0 ? validPath[validPath.length - 1] : tObj.regionId
                      if (!hier.childrenOf.has(curContainer) && curContainer !== tObj.regionId) curContainer = tObj.regionId
                      const children = hier.childrenOf.get(curContainer) ?? []
                      const q = timelinePickQuery.trim().toLowerCase().replace(/^#/, '')
                      const extCandidates = board.annotations.filter(a => a.id !== tObj.regionId && !hier.internalIds.has(a.id) && (q === '' || [a.title ?? '', a.id, annotationCode(a), a.category].join(' ').toLowerCase().includes(q)))
                      return h('div', { className: 'pan-tl-picker' },
                        h('div', { className: 'pan-tl-picker-head' },
                          h('span', { className: 'pan-hint' }, t('timelinePickPathLabel')),
                          h('button', { type: 'button', className: 'pan-btn', style: { height: '22px', padding: '0 6px', fontSize: '11px' }, onClick: () => { setTimelinePickPath([]); setTimelinePickQuery('') } }, `⌂ ${hier.region.title || hier.region.id}`),
                          validPath.map((id, idx) => {
                            const a = hier.byId.get(id)
                            return h('span', { key: id, style: { display: 'inline-flex', alignItems: 'center', gap: '3px' } },
                              h('span', { className: 'pan-hint' }, '›'),
                              h('button', { type: 'button', className: 'pan-btn', style: { height: '22px', padding: '0 6px', fontSize: '11px' }, onClick: () => { setTimelinePickPath(validPath.slice(0, idx + 1)); setTimelinePickQuery('') } }, a?.title || id),
                            )
                          }),
                          validPath.length > 0 ? h('button', { type: 'button', className: 'pan-btn', style: { height: '22px', padding: '0 6px', fontSize: '11px' }, onClick: () => { setTimelinePickPath(validPath.slice(0, -1)); setTimelinePickQuery('') } }, t('timelinePickUp')) : null,
                          h('div', { className: 'pan-spacer' }),
                          h('button', { type: 'button', className: `pan-btn${!timelineExternalMode ? ' active' : ''}`, style: { height: '22px', padding: '0 8px', fontSize: '11px' }, onClick: () => { setTimelineExternalMode(false); setTimelinePickQuery('') } }, t('timelinePickInternal')),
                          h('button', { type: 'button', className: `pan-btn${timelineExternalMode ? ' active' : ''}`, style: { height: '22px', padding: '0 8px', fontSize: '11px' }, title: t('timelineExternalModeHint'), onClick: () => { setTimelineExternalMode(true); setTimelinePickQuery('') } }, t('timelinePickExternal')),
                        ),
                        timelineExternalMode
                          ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: '4px' } },
                              h('input', { className: 'pan-input', placeholder: t('timelineExternalSearchPlaceholder'), value: timelinePickQuery, onChange: (e) => setTimelinePickQuery(e.target.value) }),
                              h('div', { className: 'pan-tl-picker-list' },
                                extCandidates.length === 0
                                  ? h('span', { className: 'pan-hint' }, t('timelineNoExternalMatches'))
                                  : extCandidates.slice(0, 80).map(a => {
                                      const added = view.timed.some(x => x.id === a.id)
                                      return h('div', { key: a.id, className: 'pan-tl-picker-row' },
                                        h('span', { className: 'pan-code' }, `#${annotationCode(a)}`),
                                        h('span', { className: 'pan-tl-picker-title' }, `${a.title || a.category} · ${a.category}`),
                                        h('button', { type: 'button', className: 'pan-btn', style: { height: '22px', padding: '0 6px', fontSize: '11px' }, disabled: added, onClick: () => addToTimeline(view.id, a.id, true) }, added ? t('timelineAlreadyReferenced') : t('timelineExternalAdd')),
                                      )
                                    })
                              ),
                            )
                          : h('div', { className: 'pan-tl-picker-list' },
                              children.length === 0
                                ? h('span', { className: 'pan-hint' }, t('timelineInternalNone'))
                                : children.map(id => {
                                    const a = hier.byId.get(id)
                                    if (!a) return null
                                    const sub = hier.childrenOf.get(id) ?? []
                                    const added = view.timed.some(x => x.id === id)
                                    return h('div', { key: id, className: 'pan-tl-picker-row' },
                                      h('span', { className: 'pan-code' }, `#${annotationCode(a)}`),
                                      h('span', { className: 'pan-tl-picker-title' }, `${a.title || a.category} · ${a.shape?.kind || a.type || ''}`),
                                      h('button', { type: 'button', className: 'pan-btn', style: { height: '22px', padding: '0 6px', fontSize: '11px' }, disabled: added, onClick: () => addToTimeline(view.id, id, false) }, added ? t('timelineAlreadyReferenced') : t('timelineReferenceThis')),
                                      sub.length > 0 ? h('button', { type: 'button', className: 'pan-btn', style: { height: '22px', padding: '0 6px', fontSize: '11px' }, onClick: () => { setTimelinePickPath([...validPath, id]); setTimelinePickQuery('') } }, t('timelineEnterChildren', { n: sub.length })) : null,
                                    )
                                  })
                            ),
                      )
                    })() : null,
                    view.timed.length > 0 ? h('div', { className: 'pan-timeline-items' },
                      h('div', { className: 'pan-hint', style: { marginBottom: '2px' } }, t('timelineItemsTitle', { n: view.timed.length })),
                      view.timed.map(ann => h('div', { key: ann.itemId, className: 'pan-timeline-item' },
                        h('span', { style: { width: '8px', height: '8px', borderRadius: '50%', background: ann.color || '#64b5f6', flex: 'none' } }),
                        h('button', { className: 'pan-timeline-item-title', title: `${ann.title}（${ann.id}）`, onClick: () => { if (R.current.viewOnly) return; revealAnnotation(ann.id); setTool('select') } }, `${ann.title || ann.category} #${annotationCode(ann)}`),
                        ann.external ? h('span', { className: 'pan-chip', style: { padding: '0 4px', color: '#ffd166' }, title: t('timelineExternalModeHint') }, t('timelineExternalTag')) : null,
                        h(NumInput, { value: ann.start, step: 0.5, onFocus: () => pushUndoPoint(), onChange: (v) => updateTimelineItemField(view.id, ann.itemId, { start: Math.max(0, Number(v) || 0) }) }),
                        h(NumInput, { value: ann.duration, step: 0.5, onFocus: () => pushUndoPoint(), onChange: (v) => updateTimelineItemField(view.id, ann.itemId, { duration: Math.max(0.1, Number(v) || 3) }) }),
                        h('input', { className: 'pan-input', style: { flex: '1 1 auto', minWidth: '80px' }, placeholder: t('timelineNotePlaceholder'), value: ann.timelineNote ?? '', onFocus: () => pushUndoPoint(), onChange: (e) => updateTimelineItemField(view.id, ann.itemId, { note: e.target.value }) }),
                        h('button', { className: 'pan-btn', style: { height: '22px', padding: '0 6px', fontSize: '11px' }, onClick: () => removeFromTimeline(view.id, ann.itemId) }, '×'),
                      )),
                    ) : null,
                  ),
                )
              })(),
            ),
            // ── right: inspector ──
            h('div', { className: 'pan-right' },
              h('div', { className: 'pan-sec-title' }, h('span', null, t('inspector')),
                selectedLink !== null ? h('span', { className: 'pan-chip' }, t('linkSection'))
                  : selectedAnn ? h('span', { className: 'pan-chip' }, selectedLocked ? `${selectedAnn.type} · 已锁定` : selectedAnn.type) : null),
              selectedLink === null && selectedLocked ? h('div', { className: 'pan-hint' }, '所在图层已锁定：解锁图层后才能修改或删除这条标注。') : null,
              selectedLink !== null ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
                h('div', { className: 'pan-hint' }, `${t('linkFrom')}: ${selectedLinkFrom?.title ?? selectedLink.from}`),
                h('div', { className: 'pan-hint' }, `${t('linkTo')}: ${selectedLinkTo?.title ?? selectedLink.to}`),
                h('div', { className: 'pan-row', style: { flexWrap: 'wrap' } },
                  h('button', { className: 'pan-btn', onClick: swapSelectedLink }, t('linkSwap')),
                  h('button', { className: 'pan-btn danger', onClick: deleteSelectedLink }, t('delete')),
                  h('button', { className: 'pan-btn', onClick: () => setSelectedLinkId('') }, t('linkDeselect')),
                ),
                h('div', { className: 'pan-row', style: { flexWrap: 'wrap' } },
                  h('button', { className: 'pan-btn', onClick: () => revealAnnotation(selectedLink.from) }, t('linkOpenFrom')),
                  h('button', { className: 'pan-btn', onClick: () => revealAnnotation(selectedLink.to) }, t('linkOpenTo')),
                ),
                h(Field, { label: t('linkLabel') },
                  h('input', { className: 'pan-input', placeholder: t('linkLabelPlaceholder'), value: selectedLink.label ?? '', onFocus: () => pushUndoPoint(), onChange: (e) => updateSelectedLink((l) => { l.label = e.target.value }) }),
                ),
                h(Field, { label: t('linkDescription') },
                  h('textarea', { className: 'pan-textarea', placeholder: t('linkDescPlaceholder'), value: selectedLink.description ?? '', onFocus: () => pushUndoPoint(), onChange: (e) => updateSelectedLink((l) => { l.description = e.target.value }) }),
                ),
                h(Field, { label: t('linkColor') },
                  h('div', { className: 'pan-row' },
                    h('input', { className: 'pan-color', type: 'color', value: selectedLink.color ?? '#ffd166', onFocus: () => pushUndoPoint(), onChange: (e) => updateSelectedLink((l) => { l.color = e.target.value }) }),
                    h('input', { className: 'pan-input', style: { flex: '1 1 auto' }, value: selectedLink.color ?? '', onFocus: () => pushUndoPoint(), onChange: (e) => updateSelectedLink((l) => { l.color = e.target.value }) }),
                  ),
                ),
                h('div', { className: 'pan-row', style: { gap: '12px', flexWrap: 'wrap' } },
                  h('label', { className: 'pan-row', style: { fontSize: '12px' } }, h('input', { type: 'checkbox', checked: selectedLink.bidirectional === true, onChange: (e) => updateSelectedLink((l) => { l.bidirectional = e.target.checked }, { undoable: true }) }), t('linkBidirectional')),
                  h('label', { className: 'pan-row', style: { fontSize: '12px' } }, h('input', { type: 'checkbox', checked: selectedLink.dashed === true, onChange: (e) => updateSelectedLink((l) => { l.dashed = e.target.checked }, { undoable: true }) }), t('linkDashed')),
                ),
                h('div', { style: { display: 'flex', flexDirection: 'column', gap: '4px' } },
                  h('label', { className: 'pan-row', style: { fontSize: '12px' } },
                    h('input', { type: 'checkbox', checked: selectedLink.physical !== false, onChange: (e) => updateSelectedLink((l) => { l.physical = e.target.checked }) }),
                    t('linkPhysical'),
                  ),
                  h('p', { className: 'pan-hint' }, t('linkPhysicalHint')),
                  (selectedLink.waypoints ?? []).length > 0 ? h('div', null,
                    h('p', { className: 'pan-hint' }, t('linkWaypointsHint', { n: (selectedLink.waypoints ?? []).length })),
                    h('button', { className: 'pan-btn', style: { alignSelf: 'flex-start', marginTop: '3px' }, onClick: () => updateSelectedLink((l) => { delete l.waypoints }) }, t('linkClearWaypoints')),
                  ) : null,
                ),
                h('p', { className: 'pan-hint' }, t('linkMeaningHint')),
                h('div', { className: 'pan-hint', style: { overflowWrap: 'anywhere' } },
                  h('div', null, `${t('aId')}: ${selectedLink.id}`),
                  h('div', null, `${t('aCreated')}: ${selectedLink.updatedAt ?? ''}`),
                ),
              ) : selectedAnn === null ? h('div', { className: 'pan-empty' },
                viewOnly ? h('p', { className: 'pan-hint', style: { marginBottom: '8px', color: '#ffd166' } }, t('viewModeHint')) : null,
                h('div', { style: { marginBottom: '6px' } }, t('noSelection')),
                h('p', { className: 'pan-hint', style: { marginBottom: '6px' } }, t('selectHint')),
                h('p', { className: 'pan-hint', style: { marginBottom: '6px' } }, t('hintLine1')),
                h('p', { className: 'pan-hint', style: { marginBottom: '6px' } }, t('hintLine2')),
                h('p', { className: 'pan-hint', style: { marginBottom: '8px' } }, t('hintLine3')),
                ext?.grid ? h('div', { className: 'pan-hint' }, `网格 ${grid.cellWidth}×${grid.cellHeight} px`) : null,
              ) : h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
                h(Field, { label: t('aTitle') },
                  h('input', { className: 'pan-input', value: selectedAnn.title ?? '', onFocus: () => pushUndoPoint(), onChange: (e) => updateSelected((ann) => { ann.title = e.target.value }) }),
                ),
                h('div', { className: 'pan-grid2' },
                  h(Field, { label: t('aCategory') },
                    h('select', { className: 'pan-select', style: { maxWidth: '100%' }, value: selectedAnn.category, onChange: (e) => {
                      const newCatId = e.target.value
                      const newCat = catById(newCatId)
                      updateSelected((ann) => {
                        const oldCat = catById(ann.category)
                        const oldProps = ann.props ?? {}
                        ann.category = newCatId
                        if (oldCat && newCat && (ann.color ?? '').toLowerCase() === oldCat.color.toLowerCase()) ann.color = newCat.color
                        const nextProps = {}
                        if (newCat) {
                          for (const f of newCat.fields ?? []) nextProps[f.key] = oldProps[f.key] !== undefined ? oldProps[f.key] : f.default
                        }
                        ann.props = nextProps
                      })
                    } }, extCats.map(c => h('option', { key: c.id, value: c.id }, `${c.glyph} ${c.name}`))),
                  ),
                  h(Field, { label: t('aLayer') },
                    h('select', { className: 'pan-select', style: { maxWidth: '100%' }, value: selectedAnn.layer, onChange: (e) => updateSelected((ann) => { ann.layer = e.target.value }) },
                      board.layers.map(l => h('option', { key: l.id, value: l.id }, l.name)),
                    ),
                  ),
                ),
                h(Field, { label: t('aColor') },
                  h('div', { className: 'pan-row' },
                    h('input', { className: 'pan-color', type: 'color', value: selectedAnn.color ?? '#64b5f6', onChange: (e) => updateSelected((ann) => { ann.color = e.target.value }) }),
                    h('input', { className: 'pan-input', style: { flex: '1 1 auto' }, value: selectedAnn.color ?? '', onFocus: () => pushUndoPoint(), onChange: (e) => updateSelected((ann) => { ann.color = e.target.value }) }),
                  ),
                ),
                h(Field, { label: t('aDesc') },
                  h('textarea', { className: 'pan-textarea', value: selectedAnn.description ?? '', placeholder: t('aDesc'), onFocus: () => pushUndoPoint(), onChange: (e) => updateSelected((ann) => { ann.description = e.target.value }) }),
                ),
                h(Field, { label: t('aTags') },
                  h('input', {
                    className: 'pan-input', placeholder: 'tag1, tag2',
                    value: tagDraft.id === selectedAnn.id ? tagDraft.text : (selectedAnn.tags ?? []).join(', '),
                    onFocus: () => { pushUndoPoint(); setTagDraft({ id: selectedAnn.id, text: (selectedAnn.tags ?? []).join(', ') }) },
                    onChange: (e) => setTagDraft({ id: selectedAnn.id, text: e.target.value }),
                    onBlur: () => {
                      if (tagDraft.id === selectedAnn.id) {
                        const parsed = tagDraft.text.split(/[,，]/).map(x => x.trim()).filter(x => x !== '')
                        updateSelected((ann) => { ann.tags = parsed })
                      }
                      setTagDraft({ id: '', text: '' })
                    },
                  }),
                ),
                h('div', { className: 'pan-sec-title' }, h('span', null, t('aGeometry'))),
                renderGeom(),
                // ── sub-region annotations section (any annotation) ──
                h('div', { className: 'pan-sec-title' }, h('span', null, t('subRegionSection')), isAreaShape(selectedAnn.shape) ? h('span', { className: 'pan-chip' }, t('subRegionChildCount', { n: selectedChildCount })) : null),
                h('div', { style: { marginBottom: '6px' } },
                  isAreaShape(selectedAnn.shape) ? h('div', null,
                    h('button', { className: 'pan-btn', disabled: selectedLocked, style: { marginBottom: '4px' }, onClick: () => enterScope(selectedAnn.id) }, t('enterSubRegion')),
                    h('p', { className: 'pan-hint' }, t('subRegionHint')),
                  ) : null,
                  h(Field, { label: t('parentRegion') }, h('select', {
                    className: 'pan-select', style: { maxWidth: '100%' }, value: selectedAnn.parentId ?? '', onChange: (e) => {
                      const val = e.target.value
                      const curScope = R.current.scopeId || ''
                      updateSelected((ann) => {
                        if (val === '') delete ann.parentId
                        else ann.parentId = val
                      }, { undoable: true })
                      if (val !== curScope) {
                        if (R.current.linkSourceId === selectedAnn.id) setLinkSourceId('')
                        setSelectedId('')
                        toastNow(t('movedToScope'))
                      }
                    },
                  },
                    h('option', { value: '' }, t('parentRegionTop')),
                    parentOptions.map(a => h('option', { key: a.id, value: a.id }, `${a.title || a.category}（${a.id.slice(-6)}）`)),
                  )),
                ),
                // ── timeline references section (explicit references + notes) ──
                h('div', { className: 'pan-sec-title' }, h('span', null, t('timelineRefsSection')),
                  (() => {
                    const refs = timelineRefsFor(board, selectedAnn.id)
                    return refs.length > 0 ? h('span', { className: 'pan-chip' }, timeSpanText({ start: refs[0].start, duration: refs[0].duration })) : null
                  })()),
                (() => {
                  const tls = Array.isArray(board.timelines) ? board.timelines : []
                  if (tls.length === 0) {
                    return h('div', null,
                      h('p', { className: 'pan-hint' }, t('timelineRefsNone')),
                      h('button', { className: 'pan-btn', style: { alignSelf: 'flex-start' }, onClick: () => createTimeline(selectedAnn.id) }, t('contextNewTimeline')),
                    )
                  }
                  return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '5px' } },
                    tls.map(tl => {
                      const it = (tl.items ?? []).find(x => x.annotationId === selectedAnn.id)
                      const tlH = tl.regionId ? timelineHierarchyClient(board, tl.regionId) : null
                      const isRegionSelf = tl.regionId === selectedAnn.id
                      const isInternal = !tlH || !tlH.ok || tlH.internalIds.has(selectedAnn.id)
                      const kidsInRegion = tlH && tlH.ok ? (tlH.childrenOf.get(selectedAnn.id) ?? []) : []
                      if (!it) {
                        return h('div', { key: tl.id, style: { display: 'flex', flexDirection: 'column', gap: '3px' } },
                          h('div', { className: 'pan-row' },
                            h('span', { style: { fontSize: '11px', flex: '1 1 auto', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, `⏱ ${tl.title || '时间轴'}${tl.regionId ? ' · 区域' : ''}`),
                            isRegionSelf
                              ? h('span', { className: 'pan-hint' }, t('timelineRegionSelf'))
                              : h('button', { className: 'pan-btn', style: { height: '22px', padding: '0 6px', fontSize: '11px', ...(!isInternal ? { color: '#ffd166', borderColor: 'rgba(255,209,102,0.5)' } : {}) }, title: !isInternal ? t('timelineExternalHint') : '', onClick: () => addToTimeline(tl.id, selectedAnn.id, !isInternal) }, !isInternal ? t('timelineExternalAdd') : t('timelineAddToTimeline')),
                          ),
                          kidsInRegion.length > 0 ? h('div', { className: 'pan-row' },
                            h('span', { className: 'pan-hint', style: { flex: '1 1 auto' } }, t('timelineChildrenHint', { n: kidsInRegion.length })),
                            h('button', { className: 'pan-btn', style: { height: '22px', padding: '0 6px', fontSize: '11px' }, onClick: () => { setTimelineId(tl.id); setTimelinePickPath([selectedAnn.id]); setTimelinePickQuery(''); setTimelineExternalMode(false); setTimelineCollapsed(false) } }, t('timelineSelectChildren')),
                          ) : null,
                        )
                      }
                      const hExt = it.external === true
                      return h('div', { key: tl.id, style: { border: '0.5px solid var(--dsw-alias-border-l1)', borderRadius: '6px', padding: '5px', display: 'flex', flexDirection: 'column', gap: '4px' } },
                        h('div', { className: 'pan-row' },
                          h('span', { style: { fontSize: '11px', flex: '1 1 auto' } }, `⏱ ${tl.title || '时间轴'}`),
                          hExt ? h('span', { className: 'pan-chip', style: { padding: '0 4px', color: '#ffd166' }, title: t('timelineExternalModeHint') }, t('timelineExternalTag')) : null,
                          h('button', { className: 'pan-btn', style: { height: '22px', padding: '0 6px', fontSize: '11px' }, onClick: () => removeFromTimeline(tl.id, it.id) }, t('timelineRemoveRef')),
                        ),
                        h('div', { className: 'pan-grid2' },
                          h(Field, { label: t('timelineStart') }, h(NumInput, { value: it.start, step: 0.5, onFocus: () => pushUndoPoint(), onChange: (v) => updateTimelineItemField(tl.id, it.id, { start: Math.max(0, Number(v) || 0) }) })),
                          h(Field, { label: t('timelineDuration') }, h(NumInput, { value: it.duration, step: 0.5, onFocus: () => pushUndoPoint(), onChange: (v) => updateTimelineItemField(tl.id, it.id, { duration: Math.max(0.1, Number(v) || 3) }) })),
                        ),
                        h('input', { className: 'pan-input', placeholder: t('timelineNotePlaceholder'), value: it.note ?? '', onFocus: () => pushUndoPoint(), onChange: (e) => updateTimelineItemField(tl.id, it.id, { note: e.target.value }) }),
                      )
                    }),
                  )
                })(),
                // ── offset direction indicator section (any annotation) ──
                h('div', { className: 'pan-sec-title' }, h('span', null, t('offsetSection')), selectedAnn.offset ? h('span', { className: 'pan-chip' }, offsetShortText(selectedAnn.offset, grid)) : null),
                h('label', { className: 'pan-row', style: { fontSize: '12px' } },
                  h('input', { type: 'checkbox', checked: !!selectedAnn.offset, onChange: (e) => {
                    const on = e.target.checked
                    updateSelected((ann) => { if (on) ann.offset = { dx: 32, dy: 0 }; else delete ann.offset }, { undoable: true })
                  } }),
                  t('offsetToggle'),
                ),
                selectedAnn.offset ? h('div', null,
                  h('p', { className: 'pan-hint', style: { marginBottom: '4px' } }, t('offsetBoundHint')),
                  h('p', { className: 'pan-hint', style: { marginBottom: '6px' } }, t('offsetPadHint')),
                  h('div', { className: 'pan-grid2' },
                    h(Field, { label: t('offsetDistance') }, h(NumInput, { value: offsetInfoClient(selectedAnn.offset, grid).distance, step: 1, onFocus: () => pushUndoPoint(), onChange: (v) => updateSelected((ann) => { const cur = ann.offset ?? { dx: 32, dy: 0 }; const ang = Math.atan2(Number(cur.dy) || 0, Number(cur.dx) || 0); const d = Math.max(1, v); ann.offset = { ...cur, dx: round2(Math.cos(ang) * d), dy: round2(Math.sin(ang) * d) } }) })),
                    h(Field, { label: t('offsetAngle') }, h(NumInput, { value: offsetInfoClient(selectedAnn.offset, grid).angle, step: 5, onFocus: () => pushUndoPoint(), onChange: (v) => updateSelected((ann) => { const cur = ann.offset ?? { dx: 32, dy: 0 }; const d = Math.hypot(Number(cur.dx) || 0, Number(cur.dy) || 0) || 32; const ang = v * Math.PI / 180; ann.offset = { ...cur, dx: round2(Math.cos(ang) * d), dy: round2(Math.sin(ang) * d) } }) })),
                  ),
                  Number(grid.cellWidth) > 0 ? h('div', { style: { marginTop: '6px' } },
                    h(Field, { label: t('offsetDistanceGrid', { unit: grid.label || '格' }) }, h(NumInput, { value: offsetInfoClient(selectedAnn.offset, grid).gridDistance, step: 0.5, onFocus: () => pushUndoPoint(), onChange: (v) => updateSelected((ann) => { const cur = ann.offset ?? { dx: 32, dy: 0 }; const ang = Math.atan2(Number(cur.dy) || 0, Number(cur.dx) || 0); const cell = ((grid.cellWidth || 16) + (grid.cellHeight || 16)) / 2; const d = Math.max(0.1, v) * cell; ann.offset = { ...cur, dx: round2(Math.cos(ang) * d), dy: round2(Math.sin(ang) * d) } }) })),
                  ) : null,
                  h('div', { style: { marginTop: '6px' } },
                    h(Field, { label: t('offsetNote') }, h('input', { className: 'pan-input', placeholder: t('offsetNotePlaceholder'), value: selectedAnn.offset.note ?? '', onFocus: () => pushUndoPoint(), onChange: (e) => updateSelected((ann) => { const cur = ann.offset ?? { dx: 32, dy: 0 }; ann.offset = { ...cur, note: e.target.value } }) })),
                    h('p', { className: 'pan-hint', style: { marginTop: '4px' } }, t('offsetNoteHint')),
                  ),
                  h('p', { className: 'pan-hint', style: { marginTop: '4px' } }, t('offsetHint', { text: offsetFullText(selectedAnn.offset, grid) })),
                ) : null,
                // ── arrow links involving this annotation ──
                h('div', { className: 'pan-sec-title' }, h('span', null, t('linksSection')), h('span', { className: 'pan-chip' }, String((board.links ?? []).filter(l => l.from === selectedAnn.id || l.to === selectedAnn.id).length))),
                (() => {
                  const related = (board.links ?? []).filter(l => l.from === selectedAnn.id || l.to === selectedAnn.id)
                  const others = [...(scopeParent ? [scopeParent] : []), ...annotations].filter(a => {
                    if (a.id === selectedAnn.id) return false
                    const lay = (board.layers ?? []).find(l => l.id === a.layer)
                    if (!lay) return true
                    return lay.visible !== false && lay.locked !== true
                  })
                  return h('div', null,
                    related.length === 0 ? h('p', { className: 'pan-hint' }, t('linksNone')) : related.map(l => {
                      const outgoing = l.from === selectedAnn.id
                      const otherId = outgoing ? l.to : l.from
                      const other = allAnnotations.find(a => a.id === otherId)
                      const arrow = l.bidirectional ? '↔' : outgoing ? '→' : '←'
                      return h('button', { key: l.id, className: 'pan-btn', style: { display: 'flex', width: '100%', justifyContent: 'flex-start', gap: '6px', marginBottom: '3px', overflow: 'hidden' }, title: l.description || l.label || t('linkDefaultLabel'), onClick: () => { setSelectedLinkId(l.id) } },
                        h('span', { style: { color: l.color || '#ffd166' } }, arrow),
                        h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: '1 1 auto', textAlign: 'left' } }, `${other?.title ?? otherId} · ${l.label || t('linkDefaultLabel')}`),
                      )
                    }),
                    others.length > 0 ? h('div', { style: { marginTop: '4px' } },
                      h('div', { className: 'pan-row', style: { marginBottom: '4px', flexWrap: 'wrap' } },
                        h('button', { className: `pan-btn${linkDir === 'out' ? ' active' : ''}`, style: { height: '24px', fontSize: '11px', padding: '0 7px' }, onClick: () => setLinkDir('out') }, t('linkDirOut')),
                        h('button', { className: `pan-btn${linkDir === 'in' ? ' active' : ''}`, style: { height: '24px', fontSize: '11px', padding: '0 7px' }, onClick: () => setLinkDir('in') }, t('linkDirIn')),
                      ),
                      (() => {
                        const q = linkTargetQuery.trim().toLowerCase()
                        const target = others.find(a => a.id === linkTargetId) ?? null
                        const matches = others.filter(a => {
                          if (q === '') return true
                          return [a.title ?? '', a.id, annotationCode(a), a.category].join(' ').toLowerCase().includes(q)
                        }).slice(0, 60)
                        const addLink = () => {
                          if (!target) return
                          const fromId = linkDir === 'in' ? target.id : selectedAnn.id
                          const toId = linkDir === 'in' ? selectedAnn.id : target.id
                          const existing = (board.links ?? []).find(l => l.from === fromId && l.to === toId)
                          if (existing) {
                            setLinkTargetId('')
                            setLinkTargetQuery('')
                            setSelectedLinkId(existing.id)
                            return
                          }
                          const link = {
                            id: makeLinkIdClient(), from: fromId, to: toId,
                            label: '', description: '', color: '#ffd166', bidirectional: false, dashed: false, physical: true,
                            author: 'manual', createdAt: nowIso(), updatedAt: nowIso(),
                          }
                          commitBoard((b) => { b.links = Array.isArray(b.links) ? b.links : []; b.links.push(link) }, { undoable: true })
                          setLinkTargetId('')
                          setLinkTargetQuery('')
                          toastNow(t('toastLinkAdded'))
                        }
                        return h('div', { className: 'pan-link-picker' },
                          h('input', { className: 'pan-input', placeholder: t('linkTargetSearchPlaceholder'), value: linkTargetQuery, onChange: (e) => setLinkTargetQuery(e.target.value) }),
                          target ? h('div', { className: 'pan-hint' }, t('linkTargetSelected', { name: `#${annotationCode(target)} ${target.title || target.category}` })) : null,
                          h('div', { className: 'pan-link-picker-list' },
                            matches.length === 0
                              ? h('span', { className: 'pan-hint' }, t('linkNoMatches'))
                              : matches.map(a => h('button', {
                                  key: a.id, type: 'button', className: `pan-link-picker-opt${a.id === linkTargetId ? ' active' : ''}`,
                                  onClick: () => setLinkTargetId(a.id),
                                },
                                  h('span', { className: 'pan-code' }, `#${annotationCode(a)}`),
                                  h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: '1 1 auto' } }, a.title || a.category),
                                )),
                          ),
                          h('button', { className: 'pan-btn', disabled: !target, onClick: addLink }, t('linkAdd')),
                        )
                      })(),
                    ) : null,
                  )
                })(),
                (selectedCat && (selectedCat.fields ?? []).length > 0) ? h('div', null,
                  h('div', { className: 'pan-sec-title' }, h('span', null, t('aProps')), h('span', { className: 'pan-chip' }, selectedCat.name)),
                  (selectedCat.fields ?? []).map(f => {
                    const val = selectedAnn.props?.[f.key]
                    const setProp = (v) => updateSelected((ann) => { ann.props = { ...(ann.props ?? {}), [f.key]: v } })
                    let control
                    if (f.type === 'textarea') control = h('textarea', { className: 'pan-textarea', style: { minHeight: '44px' }, value: String(val ?? ''), onFocus: () => pushUndoPoint(), onChange: (e) => setProp(e.target.value) })
                    else if (f.type === 'boolean') control = h('label', { className: 'pan-row', style: { fontSize: '12px' } }, h('input', { type: 'checkbox', checked: val === true, onChange: (e) => setProp(e.target.checked) }), h('span', null, val === true ? t('yes') : t('no')))
                    else if (f.type === 'select') control = h('select', { className: 'pan-select', style: { maxWidth: '100%' }, value: String(val ?? ''), onChange: (e) => setProp(e.target.value) }, (f.options ?? []).map(o => h('option', { key: o.value, value: o.value }, o.label)))
                    else if (f.type === 'number') control = h(NumInput, { value: val, step: f.step ?? 1, onFocus: () => pushUndoPoint(), onChange: (v) => setProp(v) })
                    else if (f.type === 'color') control = h('div', { className: 'pan-row' }, h('input', { className: 'pan-color', type: 'color', value: String(val ?? '#64b5f6'), onChange: (e) => setProp(e.target.value) }), h('input', { className: 'pan-input', style: { flex: '1 1 auto' }, value: String(val ?? ''), onFocus: () => pushUndoPoint(), onChange: (e) => setProp(e.target.value) }))
                    else control = h('input', { className: 'pan-input', value: String(val ?? ''), onFocus: () => pushUndoPoint(), onChange: (e) => setProp(e.target.value) })
                    return h(Field, { key: f.key, label: `${f.label}${f.required ? ' *' : ''}` }, control)
                  }),
                ) : null,
                h('div', { className: 'pan-row', style: { flexWrap: 'wrap', marginTop: '2px' } },
                  h('button', { className: 'pan-btn', onClick: duplicateSelected, title: 'Ctrl+D' }, t('duplicate')),
                  h('button', { className: 'pan-btn danger', onClick: () => deleteAnnotation(selectedId) }, t('delete')),
                ),
                h('div', { className: 'pan-hint', style: { marginTop: '4px', overflowWrap: 'anywhere' } },
                  h('div', null, `${t('aId')}: ${selectedAnn.id}`),
                  h('div', null, `${t('aCreated')}: ${selectedAnn.updatedAt ?? ''}`),
                ),
              ),
            ),
          ),
          toast ? h('div', { className: 'pan-toast' }, toast) : null,
        )
      }
      return Page
    }

    // ───────────────────────── knowledge-graph page (arrow links) ─────────────────────────
    // Force layout adapted in spirit from d3-force (ISC): repulsion, link springs, centering
    // and velocity decay are implemented locally so no extra dependency is needed.
    function createGraphPage({ t }) {
      function GraphPage() {
        const [projects, setProjects] = useState(null)
        const [project, setProject] = useState('')
        const [board, setBoard] = useState(null)
        const [ext, setExt] = useState(null)
        const [selectedNodeId, setSelectedNodeId] = useState('')
        const [selectedLinkId, setSelectedLinkId] = useState('')
        const [search, setSearch] = useState('')
        const [showIsolated, setShowIsolated] = useState(true)
        const [view, setView] = useState({ scale: 1, tx: 0, ty: 0 })
        const [canvasSize, setCanvasSize] = useState({ w: 800, h: 600 })
        const [loadError, setLoadError] = useState('')
        const [status, setStatus] = useState('')
        const [toast, setToast] = useState('')
        const [busy, setBusy] = useState(false)

        const wrapRef = useRef(null)
        const canvasRef = useRef(null)
        const R = useRef({})
        const nodesRef = useRef([])
        const linksRef = useRef([])
        const posRef = useRef(new Map())
        const alphaRef = useRef(0)
        const rafRef = useRef(0)
        const runningRef = useRef(false)
        const topoRef = useRef('')
        const autoFitRef = useRef(false)
        const dragRef = useRef(null)
        const saveTimerRef = useRef(null)
        const savingRef = useRef(false)
        const pendingSaveRef = useRef(null)
        const conflictRef = useRef(false)
        const toastTimerRef = useRef(null)

        const toastNow = useCallback((msg) => {
          setToast(msg)
          if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
          toastTimerRef.current = setTimeout(() => setToast(''), 3000)
        }, [])

        R.current = { board, ext, project, selectedNodeId, selectedLinkId, search, showIsolated, view, canvasSize }

        const selectNode = useCallback((id) => { setSelectedNodeId(id); setSelectedLinkId('') }, [])
        const selectLink = useCallback((id) => { setSelectedLinkId(id); setSelectedNodeId('') }, [])

        // ── save (only link fields are edited on this page) ──
        // Each save carries its own {project, board} snapshot so switching projects inside the
        // debounce window can never write an old board into the new project.
        const saveGraph = useCallback(async (boardToSave, projectOverride) => {
          const p = projectOverride ?? R.current.project
          const b = boardToSave ?? R.current.board
          if (!b || p === '') return
          if (savingRef.current) { pendingSaveRef.current = { board: b, project: p }; return }
          savingRef.current = true
          setStatus(t('saving'))
          try {
            const latest = (R.current.board && R.current.project === p) ? R.current.board : b
            const data = await postJson('board/save', { project: p, board: b, baseRevision: latest.meta?.revision ?? 0 })
            savingRef.current = false
            conflictRef.current = false
            const now = R.current.board
            if (now && R.current.project === p) {
              const updated = {
                ...now,
                meta: { ...(now.meta ?? {}), revision: data.revision ?? now.meta?.revision ?? 0, updatedAt: data.savedAt ?? now.meta?.updatedAt ?? nowIso() },
              }
              R.current.board = updated
              setBoard(updated)
            }
            const pending = pendingSaveRef.current
            pendingSaveRef.current = null
            if (pending && pending.project === p && pending.board !== b) void saveGraph(pending.board, pending.project)
            else if (R.current.project === p) setStatus(t('saved'))
          } catch (error) {
            savingRef.current = false
            const pending = pendingSaveRef.current
            pendingSaveRef.current = null
            if (error?.code === 'conflict' || error?.code === 'invalid') {
              // stale revision / rejected data: stop autosaving until the user refreshes
              conflictRef.current = true
              setStatus(t('saveFailed', { message: error?.message ?? String(error) }))
              return
            }
            setStatus(t('saveFailed', { message: error?.message ?? String(error) }))
            // transient failure: keep the newest snapshot for this project and retry shortly
            const retryBoard = pending && pending.project === p ? pending.board : b
            if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
            saveTimerRef.current = setTimeout(() => {
              saveTimerRef.current = null
              void saveGraph(retryBoard, p)
            }, 2500)
          }
        }, [t])

        const scheduleSave = useCallback((nextBoard) => {
          if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
          if (conflictRef.current) { setStatus(t('conflictMsg')); return }
          setStatus(t('dirty'))
          const p = R.current.project
          saveTimerRef.current = setTimeout(() => {
            saveTimerRef.current = null
            void saveGraph(nextBoard, p)
          }, 800)
        }, [saveGraph, t])

        const commitGraph = useCallback((mutator) => {
          const cur = R.current.board
          if (!cur) return
          const next = clone(cur)
          mutator(next)
          next.meta = { ...(next.meta ?? {}), updatedAt: nowIso() }
          R.current.board = next
          setBoard(next)
          scheduleSave(next)
        }, [scheduleSave])

        useEffect(() => () => {
          if (saveTimerRef.current) {
            clearTimeout(saveTimerRef.current)
            saveTimerRef.current = null
            if (!conflictRef.current && R.current.board && R.current.project !== '') {
              void saveGraph(R.current.board, R.current.project)
            }
          }
          if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
          if (rafRef.current) cancelAnimationFrame(rafRef.current)
        }, [])

        // ── view fit ──
        const fitView = useCallback(() => {
          const nodes = nodesRef.current
          const size = R.current.canvasSize
          const cw = Math.max(50, size.w)
          const chh = Math.max(50, size.h)
          if (nodes.length === 0) { setView({ scale: 1, tx: cw / 2, ty: chh / 2 }); return }
          let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
          for (const n of nodes) {
            minX = Math.min(minX, n.x - n.r)
            maxX = Math.max(maxX, n.x + n.r)
            minY = Math.min(minY, n.y - n.r)
            maxY = Math.max(maxY, n.y + n.r + 26)
          }
          const bw = Math.max(60, maxX - minX)
          const bh = Math.max(60, maxY - minY)
          const scale = clampNum(Math.min((cw - 70) / bw, (chh - 70) / bh), 0.12, 2.6)
          setView({ scale, tx: cw / 2 - ((minX + maxX) / 2) * scale, ty: chh / 2 - ((minY + maxY) / 2) * scale })
        }, [])

        // ── draw ──
        const draw = useCallback(() => {
          const canvas = canvasRef.current
          if (!canvas) return
          const dpr = Math.max(1, Math.min(2.5, window.devicePixelRatio || 1))
          const cw = Math.max(1, canvas.clientWidth)
          const chh = Math.max(1, canvas.clientHeight)
          if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(chh * dpr)) {
            canvas.width = Math.round(cw * dpr)
            canvas.height = Math.round(chh * dpr)
          }
          const ctx = canvas.getContext('2d')
          if (!ctx) return
          const st = R.current
          const viewSt = st.view
          const scale = viewSt.scale
          const tx = viewSt.tx
          const ty = viewSt.ty
          const nodes = nodesRef.current
          const links = linksRef.current
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
          ctx.clearRect(0, 0, cw, chh)
          ctx.fillStyle = '#0b0d10'
          ctx.fillRect(0, 0, cw, chh)
          if (nodes.length === 0) return
          const selNode = nodes.find(n => n.id === st.selectedNodeId) ?? null
          const selLink = links.find(l => l.id === st.selectedLinkId) ?? null
          const q = (st.search || '').trim().toLowerCase()
          const matchesNode = (n) => q === '' || [n.ann.title, n.ann.description, n.ann.category, n.catName, n.ann.id].join(' ').toLowerCase().includes(q)
          const neighbor = new Set()
          if (selNode) {
            neighbor.add(selNode.id)
            for (const l of links) {
              if (l.link.from === selNode.id) neighbor.add(l.link.to)
              if (l.link.to === selNode.id) neighbor.add(l.link.from)
            }
          }
          const linkDim = (l) => {
            if (selLink && l.id === selLink.id) return 1
            if (selNode) return (l.link.from === selNode.id || l.link.to === selNode.id) ? 1 : 0.2
            if (q !== '') return (matchesNode(l.sNode) || matchesNode(l.tNode)) ? 1 : 0.16
            return 1
          }
          const nodeDim = (n) => {
            if (q !== '') return matchesNode(n) ? 1 : 0.18
            if (selLink) return (selLink.link.from === n.id || selLink.link.to === n.id) ? 1 : 0.18
            if (selNode) return neighbor.has(n.id) ? 1 : 0.2
            return 1
          }
          const curveOf = (a, b) => {
            const dx = b.x - a.x
            const dy = b.y - a.y
            const len = Math.hypot(dx, dy)
            const curve = Math.min(70, Math.max(18, len * 0.14))
            const nx = len > 1e-6 ? -dy / len : 0
            const ny = len > 1e-6 ? dx / len : 0
            const ctrl = { x: (a.x + b.x) / 2 + nx * curve, y: (a.y + b.y) / 2 + ny * curve }
            const at = (t) => {
              const u = 1 - t
              return { x: u * u * a.x + 2 * u * t * ctrl.x + t * t * b.x, y: u * u * a.y + 2 * u * t * ctrl.y + t * t * b.y }
            }
            return { ctrl, at, mid: () => at(0.5) }
          }
          ctx.save()
          ctx.translate(tx, ty)
          ctx.scale(scale, scale)
          const arrow = (x1, y1, x2, y2, color, size) => {
            const ang = Math.atan2(y2 - y1, x2 - x1)
            ctx.save()
            ctx.fillStyle = color
            ctx.beginPath()
            ctx.moveTo(x2, y2)
            ctx.lineTo(x2 - Math.cos(ang - 0.42) * size, y2 - Math.sin(ang - 0.42) * size)
            ctx.lineTo(x2 - Math.cos(ang + 0.42) * size, y2 - Math.sin(ang + 0.42) * size)
            ctx.closePath()
            ctx.fill()
            ctx.restore()
          }
          const linkLabels = []
          const ordered = links.slice().sort((a, b) => (a.id === st.selectedLinkId ? 1 : 0) - (b.id === st.selectedLinkId ? 1 : 0))
          for (const l of ordered) {
            const a = l.sNode
            const b = l.tNode
            if (!a || !b || a === b) continue
            const curve = curveOf(a, b)
            const dim = linkDim(l)
            const isSel = l.id === st.selectedLinkId
            const color = l.link.color || '#ffd166'
            ctx.save()
            ctx.globalAlpha = dim
            ctx.strokeStyle = color
            ctx.lineWidth = (isSel ? 3.4 : 2.1) / scale
            ctx.lineCap = 'round'
            if (l.link.dashed) ctx.setLineDash([8 / scale, 5 / scale])
            ctx.beginPath()
            ctx.moveTo(a.x, a.y)
            ctx.quadraticCurveTo(curve.ctrl.x, curve.ctrl.y, b.x, b.y)
            ctx.stroke()
            ctx.setLineDash([])
            // arrowheads stop at the node rim
            const tb = curve.at(0.5)
            const bDist = Math.hypot(b.x - curve.ctrl.x, b.y - curve.ctrl.y) || 1
            const bT = Math.max(0.12, Math.min(0.98, 1 - (b.r + 3) / bDist))
            const bTip = curve.at(bT)
            arrow(bTip.x - (curve.ctrl.x - bTip.x) * 0.02, bTip.y - (curve.ctrl.y - bTip.y) * 0.02, bTip.x, bTip.y, color, 11 / scale)
            if (l.link.bidirectional) {
              const aDist = Math.hypot(a.x - curve.ctrl.x, a.y - curve.ctrl.y) || 1
              const aT = Math.max(0.02, Math.min(0.88, (a.r + 3) / aDist))
              const aTip = curve.at(aT)
              arrow(aTip.x + (curve.ctrl.x - aTip.x) * 0.02, aTip.y + (curve.ctrl.y - aTip.y) * 0.02, aTip.x, aTip.y, color, 11 / scale)
            }
            ctx.restore()
            linkLabels.push({ l, curve, dim, isSel, color })
          }
          for (const n of nodes) {
            const dim = nodeDim(n)
            const isSel = n.id === st.selectedNodeId
            ctx.save()
            ctx.globalAlpha = dim
            ctx.beginPath()
            ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2)
            ctx.fillStyle = n.color
            ctx.fill()
            ctx.lineWidth = (isSel ? 3.2 : 2) / scale
            ctx.strokeStyle = isSel ? '#ffffff' : '#0b0d10'
            ctx.stroke()
            if (isSel) {
              ctx.beginPath()
              ctx.arc(n.x, n.y, n.r + 6 / scale, 0, Math.PI * 2)
              ctx.lineWidth = 1.6 / scale
              ctx.strokeStyle = 'rgba(255,255,255,0.75)'
              ctx.setLineDash([5 / scale, 4 / scale])
              ctx.stroke()
              ctx.setLineDash([])
            }
            ctx.restore()
          }
          ctx.restore()
          // screen-space glyphs + labels
          ctx.save()
          ctx.textBaseline = 'middle'
          for (const n of nodes) {
            const dim = nodeDim(n)
            const sx = n.x * scale + tx
            const sy = n.y * scale + ty
            if (sx < -90 || sy < -90 || sx > cw + 90 || sy > chh + 90) continue
            const isSel = n.id === st.selectedNodeId
            ctx.globalAlpha = dim
            ctx.textAlign = 'center'
            const glyphSize = Math.max(10, Math.round(n.r * scale * 0.9))
            ctx.font = `${glyphSize}px "Microsoft YaHei", "PingFang SC", system-ui, sans-serif`
            ctx.fillStyle = glyphColor(n.color)
            ctx.fillText(n.glyph, sx, sy + 0.5)
            ctx.textAlign = 'left'
            ctx.font = '11px "Microsoft YaHei", "PingFang SC", system-ui, sans-serif'
            const title = n.ann.title || n.catName || n.ann.category
            const tw = ctx.measureText(title).width
            const labelY = sy + Math.max(14, n.r * scale * 0.62) + 12
            ctx.fillStyle = 'rgba(10,12,16,0.8)'
            ctx.fillRect(sx - tw / 2 - 4, labelY - 8, tw + 8, 15)
            ctx.fillStyle = isSel ? '#ffffff' : (n.color || '#e6e6e6')
            ctx.fillText(title, sx - tw / 2, labelY + 0.5)
            ctx.globalAlpha = 1
          }
          ctx.textAlign = 'left'
          ctx.font = '10px "Microsoft YaHei", "PingFang SC", system-ui, sans-serif'
          for (const { l, curve, dim, isSel, color } of linkLabels) {
            const mid = curve.mid()
            const sx = mid.x * scale + tx
            const sy = mid.y * scale + ty
            if (sx < -170 || sy < -30 || sx > cw + 90 || sy > chh + 30) continue
            const label = `${l.link.label || t('linkDefaultLabel')}${l.link.bidirectional ? ' ↔' : ''}`
            const wText = ctx.measureText(label).width
            ctx.globalAlpha = Math.max(0.18, dim)
            ctx.fillStyle = isSel ? 'rgba(10,12,16,0.95)' : 'rgba(10,12,16,0.8)'
            ctx.fillRect(sx - wText / 2 - 5, sy - 8, wText + 10, 16)
            ctx.fillStyle = color
            ctx.fillText(label, sx - wText / 2, sy + 0.5)
            if (isSel) {
              ctx.strokeStyle = 'rgba(255,255,255,0.75)'
              ctx.lineWidth = 1
              ctx.strokeRect(sx - wText / 2 - 5, sy - 8, wText + 10, 16)
            }
            ctx.globalAlpha = 1
          }
          ctx.restore()
        }, [t])

        // ── force simulation ──
        const stepSimulation = (alpha) => {
          const nodes = nodesRef.current
          const links = linksRef.current
          const n = nodes.length
          for (let i = 0; i < n; i += 1) { nodes[i].fx = 0; nodes[i].fy = 0 }
          for (let i = 0; i < n; i += 1) {
            const a = nodes[i]
            for (let j = i + 1; j < n; j += 1) {
              const b = nodes[j]
              let dx = b.x - a.x
              let dy = b.y - a.y
              let d2 = dx * dx + dy * dy
              if (d2 < 1) { d2 = 1; dx = (i + 1) * 0.01; dy = (j + 1) * 0.01 }
              const d = Math.sqrt(d2)
              const ux = dx / d
              const uy = dy / d
              const rep = 9000 / d2
              a.fx -= ux * rep
              a.fy -= uy * rep
              b.fx += ux * rep
              b.fy += uy * rep
              const minD = a.r + b.r + 46
              if (d < minD) {
                const push = (minD - d) * 0.4
                a.fx -= ux * push
                a.fy -= uy * push
                b.fx += ux * push
                b.fy += uy * push
              }
            }
          }
          const LINK_LEN = 230
          for (const l of links) {
            const a = l.sNode
            const b = l.tNode
            if (!a || !b || a === b) continue
            const dx = b.x - a.x
            const dy = b.y - a.y
            const d = Math.hypot(dx, dy) || 1
            const f = (d - LINK_LEN) * 0.018
            const fx = (dx / d) * f
            const fy = (dy / d) * f
            a.fx += fx
            a.fy += fy
            b.fx -= fx
            b.fy -= fy
          }
          for (const node of nodes) {
            node.fx -= node.x * 0.008
            node.fy -= node.y * 0.008
            if (node.fixed) { node.vx = 0; node.vy = 0; continue }
            node.vx = (node.vx + node.fx * alpha) * 0.62
            node.vy = (node.vy + node.fy * alpha) * 0.62
            node.x += node.vx
            node.y += node.vy
          }
        }

        const startSim = useCallback(() => {
          if (runningRef.current) return
          runningRef.current = true
          const tick = () => {
            const a = alphaRef.current
            if (a > 0.012) {
              stepSimulation(a)
              alphaRef.current = a * (nodesRef.current.length > 120 ? 0.95 : 0.985)
              rafRef.current = requestAnimationFrame(tick)
            } else {
              runningRef.current = false
              rafRef.current = 0
              if (autoFitRef.current) {
                autoFitRef.current = false
                fitView()
              }
            }
            draw()
          }
          rafRef.current = requestAnimationFrame(tick)
        }, [draw, fitView])

        const reheat = useCallback((a) => {
          alphaRef.current = Math.max(alphaRef.current, a)
          startSim()
        }, [startSim])

        // ── graph data sync ──
        const syncGraph = useCallback(() => {
          const b = R.current.board
          const extNow = R.current.ext
          const anns = b?.annotations ?? []
          const allLinks = (b?.links ?? []).filter(l => anns.some(a => a.id === l.from) && anns.some(a => a.id === l.to))
          const deg = new Map()
          const out = new Map()
          const inc = new Map()
          for (const l of allLinks) {
            deg.set(l.from, (deg.get(l.from) ?? 0) + 1)
            deg.set(l.to, (deg.get(l.to) ?? 0) + 1)
            out.set(l.from, (out.get(l.from) ?? 0) + 1)
            inc.set(l.to, (inc.get(l.to) ?? 0) + 1)
          }
          const hiddenLayers = new Set((b?.layers ?? []).filter(l => l.visible === false).map(l => l.id))
          const visible = anns.filter(a => !hiddenLayers.has(a.layer) && (R.current.showIsolated || (deg.get(a.id) ?? 0) > 0))
          const catMap = new Map((extNow?.categories ?? []).map(c => [c.id, c]))
          const nodes = []
          visible.forEach((ann, index) => {
            let node = posRef.current.get(ann.id)
            if (!node) {
              const angle = index * 2.399963229728653
              const radius = 80 * Math.sqrt(index + 0.6)
              node = { id: ann.id, x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, vx: 0, vy: 0, fixed: false }
              posRef.current.set(ann.id, node)
            }
            const cat = catMap.get(ann.category) ?? null
            node.ann = ann
            node.degree = deg.get(ann.id) ?? 0
            node.out = out.get(ann.id) ?? 0
            node.inn = inc.get(ann.id) ?? 0
            node.r = 15 + Math.min(17, node.degree * 2.2)
            node.color = ann.color || cat?.color || '#64b5f6'
            node.glyph = cat?.glyph || '●'
            node.catName = cat?.name || ann.category
            nodes.push(node)
          })
          // keep positions of annotations that still exist (hiding/showing isolated nodes must not reset them)
          const existingIds = new Set(anns.map(a => a.id))
          for (const key of [...posRef.current.keys()]) {
            if (!existingIds.has(key)) posRef.current.delete(key)
          }
          nodesRef.current = nodes
          const nodeMap = new Map(nodes.map(n => [n.id, n]))
          linksRef.current = allLinks
            .filter(l => nodeMap.has(l.from) && nodeMap.has(l.to))
            .map(l => ({ id: l.id, link: l, sNode: nodeMap.get(l.from), tNode: nodeMap.get(l.to) }))
          // clear selections that are no longer visible / exist
          const nodeIds = new Set(nodes.map(n => n.id))
          if (R.current.selectedNodeId && !nodeIds.has(R.current.selectedNodeId)) setSelectedNodeId('')
          const linkIds = new Set(linksRef.current.map(l => l.id))
          if (R.current.selectedLinkId && !linkIds.has(R.current.selectedLinkId)) setSelectedLinkId('')
          const sig = nodes.map(n => `${n.id}:${n.out}:${n.inn}`).join('|') + '#' + linksRef.current.map(l => `${l.id}:${l.link.from}>${l.link.to}`).join('|')
          if (sig !== topoRef.current) {
            const hadTopo = topoRef.current !== ''
            topoRef.current = sig
            // bounded synchronous settle (keeps huge boards responsive)
            const iters = nodes.length > 120 ? 0 : nodes.length > 60 ? 70 : 260
            if (iters > 0) {
              let a = 0.95
              for (let i = 0; i < iters && a > 0.015; i += 1) {
                stepSimulation(a)
                a *= 0.985
              }
            }
            autoFitRef.current = !hadTopo && nodes.length > 0
            if (iters === 0) {
              alphaRef.current = 0.9
              startSim()
            } else if (hadTopo && nodes.length > 0) {
              alphaRef.current = 0.1
              startSim()
            } else {
              alphaRef.current = 0
              if (!hadTopo) setTimeout(() => { fitView(); draw() }, 30)
            }
          }
        }, [draw, fitView, startSim])

        useEffect(() => { syncGraph() }, [board, ext, showIsolated, syncGraph])
        useEffect(() => { draw() })

        // canvas resize
        useEffect(() => {
          const el = wrapRef.current
          if (!el) return undefined
          const measure = () => {
            const next = { w: Math.max(50, el.clientWidth), h: Math.max(50, el.clientHeight) }
            R.current.canvasSize = next
            setCanvasSize(next)
          }
          measure()
          if (typeof ResizeObserver !== 'undefined') {
            const ro = new ResizeObserver(measure)
            ro.observe(el)
            return () => ro.disconnect()
          }
          window.addEventListener('resize', measure)
          return () => window.removeEventListener('resize', measure)
        }, [])

        // ── loading ──
        const openProject = useCallback(async (id) => {
          if (!id) return
          // flush pending edits of the previous board with its own project id before switching
          if (saveTimerRef.current) {
            clearTimeout(saveTimerRef.current)
            saveTimerRef.current = null
            if (!conflictRef.current && R.current.board && R.current.project !== '') {
              await saveGraph(R.current.board, R.current.project)
            }
          }
          setBusy(true)
          setLoadError('')
          try {
            const data = await getJson(`board?project=${encodeURIComponent(id)}`)
            conflictRef.current = false
            posRef.current = new Map()
            topoRef.current = ''
            setBoard(data.board)
            setExt(data.extension ?? null)
            setProject(id)
            setSelectedNodeId('')
            setSelectedLinkId('')
            setSearch('')
            try { localStorage.setItem('plane-annot:last', id) } catch { /* ignore */ }
          } catch (error) {
            const msg = error instanceof Error ? error.message : String(error)
            const text = t('graphLoadFailed', { message: msg })
            setLoadError(text)
            toastNow(text)
          }
          setBusy(false)
        }, [saveGraph, t, toastNow])

        useEffect(() => {
          let alive = true
          ;(async () => {
            setBusy(true)
            try {
              const data = await getJson('projects')
              if (!alive) return
              const list = Array.isArray(data.projects) ? data.projects : []
              setProjects(list)
              let last = ''
              try { last = localStorage.getItem('plane-annot:last') ?? '' } catch { /* ignore */ }
              const pick = list.find(p => p.id === last) ?? list[0] ?? null
              if (pick) await openProject(pick.id)
            } catch (error) {
              if (alive) setLoadError(t('graphLoadFailed', { message: error instanceof Error ? error.message : String(error) }))
            }
            if (alive) setBusy(false)
          })()
          return () => { alive = false }
          // eslint-disable-next-line react-hooks/exhaustive-deps
        }, [])

        // ── pointer / wheel interaction ──
        const graphPoint = useCallback((e) => {
          const canvas = canvasRef.current
          const rect = canvas.getBoundingClientRect()
          const sx = e.clientX - rect.left
          const sy = e.clientY - rect.top
          const v = R.current.view
          return { x: (sx - v.tx) / v.scale, y: (sy - v.ty) / v.scale, sx, sy }
        }, [])

        const nodeAt = useCallback((gp) => {
          const nodes = nodesRef.current
          const scale = R.current.view.scale
          let best = null
          let bestD = Infinity
          for (const n of nodes) {
            const d = Math.hypot(gp.x - n.x, gp.y - n.y)
            const hit = Math.max(n.r + 4 / scale, 11 / scale)
            if (d <= hit && d < bestD) { best = n; bestD = d }
          }
          return best
        }, [])

        const linkAt = useCallback((gp) => {
          const links = linksRef.current
          const tol = 9 / R.current.view.scale
          for (let li = links.length - 1; li >= 0; li -= 1) {
            const l = links[li]
            const a = l.sNode
            const b = l.tNode
            if (!a || !b || a === b) continue
            const dx = b.x - a.x
            const dy = b.y - a.y
            const len = Math.hypot(dx, dy)
            const curve = Math.min(70, Math.max(18, len * 0.14))
            const nx = len > 1e-6 ? -dy / len : 0
            const ny = len > 1e-6 ? dx / len : 0
            const cx = (a.x + b.x) / 2 + nx * curve
            const cy = (a.y + b.y) / 2 + ny * curve
            const at = (t2) => {
              const u = 1 - t2
              return { x: u * u * a.x + 2 * u * t2 * cx + t2 * t2 * b.x, y: u * u * a.y + 2 * u * t2 * cy + t2 * t2 * b.y }
            }
            let prev = at(0.12)
            for (let i = 1; i <= 12; i += 1) {
              const cur = at(0.12 + (i / 12) * 0.76)
              if (distPointSeg(gp.x, gp.y, prev.x, prev.y, cur.x, cur.y) <= tol) return l
              prev = cur
            }
          }
          return null
        }, [])

        const onPointerDown = useCallback((e) => {
          if (!R.current.board || e.button !== 0) return
          e.preventDefault()
          canvasRef.current?.setPointerCapture?.(e.pointerId)
          const gp = graphPoint(e)
          const node = nodeAt(gp)
          if (node) {
            selectNode(node.id)
            node.fixed = true
            dragRef.current = { type: 'node', node, ox: node.x - gp.x, oy: node.y - gp.y, startX: e.clientX, startY: e.clientY }
            return
          }
          const link = linkAt(gp)
          if (link) {
            selectLink(link.link.id)
            return
          }
          dragRef.current = { type: 'pan', startX: e.clientX, startY: e.clientY, tx: R.current.view.tx, ty: R.current.view.ty, moved: false }
        }, [graphPoint, linkAt, nodeAt, selectLink, selectNode])

        const onPointerMove = useCallback((e) => {
          const d = dragRef.current
          if (!d) return
          if (d.type === 'node') {
            const gp = graphPoint(e)
            d.node.x = gp.x + d.ox
            d.node.y = gp.y + d.oy
            d.node.vx = 0
            d.node.vy = 0
            reheat(0.12)
            draw()
          } else if (d.type === 'pan') {
            if (Math.abs(e.clientX - d.startX) > 2 || Math.abs(e.clientY - d.startY) > 2) d.moved = true
            const next = { ...R.current.view, tx: d.tx + (e.clientX - d.startX), ty: d.ty + (e.clientY - d.startY) }
            R.current.view = next
            setView(next)
          }
        }, [draw, graphPoint, reheat])

        const onPointerUp = useCallback(() => {
          const d = dragRef.current
          dragRef.current = null
          if (!d) return
          if (d.type === 'node') {
            d.node.fixed = false
            reheat(0.12)
          } else if (d.type === 'pan' && !d.moved) {
            setSelectedNodeId('')
            setSelectedLinkId('')
          }
        }, [reheat])

        const onWheel = useCallback((e) => {
          if (!R.current.board) return
          e.preventDefault()
          const canvas = canvasRef.current
          if (!canvas) return
          const rect = canvas.getBoundingClientRect()
          const sx = e.clientX - rect.left
          const sy = e.clientY - rect.top
          const v = R.current.view
          const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12
          const newScale = clampNum(v.scale * factor, 0.06, 5)
          const wx = (sx - v.tx) / v.scale
          const wy = (sy - v.ty) / v.scale
          const next = { scale: newScale, tx: sx - wx * newScale, ty: sy - wy * newScale }
          R.current.view = next
          setView(next)
        }, [])

        useEffect(() => {
          const canvas = canvasRef.current
          if (!canvas) return undefined
          const handler = (e) => onWheel(e)
          canvas.addEventListener('wheel', handler, { passive: false })
          return () => canvas.removeEventListener('wheel', handler)
        }, [onWheel])

        // ── link edits from the side panel ──
        const updateLinkGraph = useCallback((id, mutator) => {
          commitGraph((b) => {
            const l = (b.links ?? []).find(x => x.id === id)
            if (!l) return
            mutator(l)
            l.updatedAt = nowIso()
          })
        }, [commitGraph])

        const swapLinkGraph = useCallback((id) => {
          commitGraph((b) => {
            const l = (b.links ?? []).find(x => x.id === id)
            if (!l) return
            const from = l.from
            l.from = l.to
            l.to = from
            l.updatedAt = nowIso()
          })
        }, [commitGraph])

        const deleteLinkGraph = useCallback((id) => {
          commitGraph((b) => { b.links = (b.links ?? []).filter(l => l.id !== id) })
          setSelectedLinkId('')
          toastNow(t('toastLinkDeleted'))
        }, [commitGraph, toastNow, t])

        // ── derived data for the side panel ──
        const annotations = board?.annotations ?? []
        const selectedNodeAnn = annotations.find(a => a.id === selectedNodeId) ?? null
        const selectedNodeCat = selectedNodeAnn ? ((ext?.categories ?? []).find(c => c.id === selectedNodeAnn.category) ?? null) : null
        const selectedLink = (board?.links ?? []).find(l => l.id === selectedLinkId) ?? null
        const allLinks = (board?.links ?? []).filter(l => annotations.some(a => a.id === l.from) && annotations.some(a => a.id === l.to))
        const titleOf = (id) => annotations.find(a => a.id === id)?.title || id
        const outgoing = selectedNodeAnn ? allLinks.filter(l => l.from === selectedNodeAnn.id) : []
        const incoming = selectedNodeAnn ? allLinks.filter(l => l.to === selectedNodeAnn.id) : []
        const degree = outgoing.length + incoming.length

        const renderLinkRow = (l, dir) => h('button', {
          key: l.id, className: 'pan-graph-link-row',
          onClick: () => selectLink(l.id),
          title: l.description || l.label || t('linkDefaultLabel'),
        },
          h('span', { style: { color: l.color || '#ffd166' } }, l.bidirectional ? '↔' : dir),
          h('span', { style: { flex: '1 1 auto', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
            dir === 'all' ? `${titleOf(l.from)} → ${titleOf(l.to)} · ${l.label || t('linkDefaultLabel')}` : `${titleOf(dir === 'out' ? l.to : l.from)} · ${l.label || t('linkDefaultLabel')}`),
        )

        const sidePanel = selectedLink !== null
          ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
            h('div', { className: 'pan-sec-title' }, h('span', null, t('linkSection')), h('span', { className: 'pan-chip' }, selectedLink.id.slice(0, 10))),
            h('div', { className: 'pan-hint' }, `${t('linkFrom')}: ${titleOf(selectedLink.from)}`),
            h('div', { className: 'pan-hint' }, `${t('linkTo')}: ${titleOf(selectedLink.to)}`),
            h('div', { className: 'pan-row', style: { flexWrap: 'wrap' } },
              h('button', { className: 'pan-btn', onClick: () => selectNode(selectedLink.from) }, t('linkOpenFrom')),
              h('button', { className: 'pan-btn', onClick: () => selectNode(selectedLink.to) }, t('linkOpenTo')),
            ),
            h(Field, { label: t('linkLabel') },
              h('input', { className: 'pan-input', placeholder: t('linkLabelPlaceholder'), value: selectedLink.label ?? '', onChange: (e) => updateLinkGraph(selectedLink.id, (l) => { l.label = e.target.value }) }),
            ),
            h(Field, { label: t('linkDescription') },
              h('textarea', { className: 'pan-textarea', placeholder: t('linkDescPlaceholder'), value: selectedLink.description ?? '', onChange: (e) => updateLinkGraph(selectedLink.id, (l) => { l.description = e.target.value }) }),
            ),
            h(Field, { label: t('linkColor') },
              h('div', { className: 'pan-row' },
                h('input', { className: 'pan-color', type: 'color', value: selectedLink.color ?? '#ffd166', onChange: (e) => updateLinkGraph(selectedLink.id, (l) => { l.color = e.target.value }) }),
                h('input', { className: 'pan-input', style: { flex: '1 1 auto' }, value: selectedLink.color ?? '', onChange: (e) => updateLinkGraph(selectedLink.id, (l) => { l.color = e.target.value }) }),
              ),
            ),
            h('div', { className: 'pan-row', style: { gap: '12px', flexWrap: 'wrap' } },
              h('label', { className: 'pan-row', style: { fontSize: '12px' } }, h('input', { type: 'checkbox', checked: selectedLink.bidirectional === true, onChange: (e) => updateLinkGraph(selectedLink.id, (l) => { l.bidirectional = e.target.checked }) }), t('linkBidirectional')),
              h('label', { className: 'pan-row', style: { fontSize: '12px' } }, h('input', { type: 'checkbox', checked: selectedLink.dashed === true, onChange: (e) => updateLinkGraph(selectedLink.id, (l) => { l.dashed = e.target.checked }) }), t('linkDashed')),
              h('label', { className: 'pan-row', style: { fontSize: '12px' } }, h('input', { type: 'checkbox', checked: selectedLink.physical !== false, onChange: (e) => updateLinkGraph(selectedLink.id, (l) => { l.physical = e.target.checked }) }), t('linkPhysical')),
            ),
            (selectedLink.waypoints ?? []).length > 0 ? h('p', { className: 'pan-hint' }, t('linkWaypointsHint', { n: (selectedLink.waypoints ?? []).length })) : null,
            h('div', { className: 'pan-row', style: { flexWrap: 'wrap' } },
              h('button', { className: 'pan-btn', onClick: () => swapLinkGraph(selectedLink.id) }, t('linkSwap')),
              h('button', { className: 'pan-btn danger', onClick: () => deleteLinkGraph(selectedLink.id) }, t('delete')),
              h('button', { className: 'pan-btn', onClick: () => { setSelectedLinkId(''); setSelectedNodeId('') } }, t('linkDeselect')),
            ),
            h('p', { className: 'pan-hint' }, t('graphEditHint')),
          )
          : selectedNodeAnn !== null
            ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
              h('div', { className: 'pan-sec-title' }, h('span', null, selectedNodeAnn.title || selectedNodeCat?.name || selectedNodeAnn.category), h('span', { className: 'pan-chip' }, selectedNodeCat?.name || selectedNodeAnn.category)),
              h('p', { className: 'pan-hint' }, t('graphDegree', { n: degree, out: outgoing.length, inn: incoming.length })),
              selectedNodeAnn.description ? h('p', { className: 'pan-hint', style: { whiteSpace: 'pre-wrap' } }, selectedNodeAnn.description) : null,
              h('div', { className: 'pan-sec-title' }, h('span', null, t('graphOutgoing', { n: outgoing.length }))),
              outgoing.length === 0 ? h('p', { className: 'pan-hint' }, t('graphNoOutgoing')) : h('div', { className: 'pan-graph-list' }, outgoing.map(l => renderLinkRow(l, 'out'))),
              h('div', { className: 'pan-sec-title' }, h('span', null, t('graphIncoming', { n: incoming.length }))),
              incoming.length === 0 ? h('p', { className: 'pan-hint' }, t('graphNoIncoming')) : h('div', { className: 'pan-graph-list' }, incoming.map(l => renderLinkRow(l, 'in'))),
            )
            : h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
              h('div', { className: 'pan-sec-title' }, h('span', null, t('graphSelectTitle'))),
              h('p', { className: 'pan-hint' }, t('graphSelectHint')),
              h('div', { className: 'pan-sec-title' }, h('span', null, t('graphAllLinks', { n: allLinks.length }))),
              allLinks.length === 0 ? h('p', { className: 'pan-hint' }, t('graphNoLinks')) : h('div', { className: 'pan-graph-list' }, allLinks.map(l => renderLinkRow(l, 'all'))),
            )

        return h('div', { className: 'pan-page' },
          h('style', null, CSS_TEXT),
          h('div', { className: 'pan-top' },
            h('div', { className: 'pan-brand' },
              h('div', { className: 'pan-brand-title' }, t('graphTitle')),
              h('div', { className: 'pan-brand-sub' }, t('graphSubtitle')),
            ),
            h('select', { className: 'pan-select', value: project, title: t('graphProject'), onChange: (e) => { const id = e.target.value; if (id) void openProject(id) } },
              (projects ?? []).map(p => h('option', { key: p.id, value: p.id }, p.title ? `${p.title}（${p.id}）` : p.id)),
            ),
            h('button', { className: 'pan-btn', disabled: busy, onClick: () => { if (project) void openProject(project) } }, t('graphRefresh')),
            h('input', { className: 'pan-input', style: { width: '190px' }, placeholder: t('graphSearchPlaceholder'), value: search, onChange: (e) => setSearch(e.target.value) }),
            h('label', { className: 'pan-row', style: { fontSize: '11px', color: 'var(--dsw-alias-label-secondary)' } },
              h('input', { type: 'checkbox', checked: showIsolated, onChange: (e) => setShowIsolated(e.target.checked) }), t('graphIsolated')),
            h('div', { className: 'pan-spacer' }),
            h('span', { className: 'pan-hint' }, t('graphStats', { nodes: annotations.length, links: allLinks.length })),
            h('div', { className: 'pan-status' },
              loadError !== '' ? h('span', { className: 'err' }, loadError)
                : status ? h('span', null, status) : null,
            ),
          ),
          h('div', { className: 'pan-graph-main' },
            h('div', { className: 'pan-graph-canvas', ref: wrapRef },
              h('canvas', { ref: canvasRef, onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp, onContextMenu: (e) => e.preventDefault() }),
              h('button', { className: 'pan-btn', style: { position: 'absolute', right: '10px', top: '10px' }, onClick: () => fitView() }, t('graphFit')),
              board === null ? h('div', { className: 'pan-graph-empty' }, busy ? t('graphLoading') : (loadError || t('graphNoProjects'))) : null,
              board !== null && annotations.length === 0 ? h('div', { className: 'pan-graph-empty' }, t('graphEmpty')) : null,
              board !== null && annotations.length > 0 && allLinks.length === 0 ? h('div', { className: 'pan-graph-empty' }, t('graphNoLinks')) : null,
              board !== null ? h('div', { className: 'pan-graph-hint-bottom' }, t('graphHint')) : null,
            ),
            h('div', { className: 'pan-graph-side' }, sidePanel),
          ),
          toast ? h('div', { className: 'pan-toast' }, toast) : null,
        )
      }
      return GraphPage
    }

    function createImagePresetPanel({ t }) {
      function ImagePresetPanel(props) {
        const info = typeof props?.useTabInfo === 'function' ? props.useTabInfo() : null
        const params = info?.tab?.navigation?.params ?? {}
        const imageUrl = typeof params.url === 'string' ? params.url : ''
        const imageName = typeof params.name === 'string' && params.name !== '' ? params.name : 'image.png'
        const imagePath = typeof params.path === 'string' ? params.path : ''
        const [extensions, setExtensions] = useState([])
        const [form, setForm] = useState({ id: '', title: '', description: '', extension: 'generic' })
        const [status, setStatus] = useState('')
        const [busy, setBusy] = useState(false)
        const [imgError, setImgError] = useState(false)
        useEffect(() => {
          let alive = true
          Promise.resolve().then(() => getJson('extensions')).then(data => {
            if (alive && Array.isArray(data?.extensions)) setExtensions(data.extensions)
          }).catch(() => { /* extension list optional */ })
          return () => { alive = false }
        }, [])
        const createBoard = async () => {
          const id = form.id.trim()
          if (id === '') { setStatus(t('imagePresetIdRequired')); return }
          if (!imageUrl) { setStatus(t('imagePresetNoImage')); return }
          setBusy(true)
          setStatus(t('imagePresetCreating'))
          try {
            const resp = await fetch(imageUrl, { credentials: 'same-origin' })
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
            const blob = await resp.blob()
            const dataUrl = await new Promise((resolve, reject) => {
              const fr = new FileReader()
              fr.onload = () => resolve(fr.result)
              fr.onerror = () => reject(new Error('read failed'))
              fr.readAsDataURL(blob)
            })
            const title = form.title.trim() || id
            await postJson('projects/create', {
              project: id, title, description: form.description,
              extension: form.extension || 'generic', width: 1280, height: 720,
            })
            await postJson('background', { project: id, filename: imageName || 'image.png', dataUrl, fitCanvas: true })
            setStatus(t('imagePresetDone', { id }))
          } catch (error) {
            setStatus(t('imagePresetFailed', { message: error instanceof Error ? error.message : String(error) }))
          }
          setBusy(false)
        }
        const extList = extensions.length > 0 ? extensions : [{ id: 'generic', name: '通用平面标注', base: true }]
        return h('div', { className: 'pan-image-preset' },
          h('style', null, CSS_TEXT),
          h('div', { className: 'pan-sec-title', style: { margin: 0 } }, h('span', null, t('imagePresetHeading'))),
          h('p', { className: 'pan-hint', style: { margin: 0 } }, t('imagePresetIntro')),
          imageUrl ? h('img', { src: imageUrl, alt: imageName, onError: () => setImgError(true) }) : h('p', { className: 'pan-hint' }, t('imagePresetNoImage')),
          imgError ? h('p', { className: 'pan-hint' }, t('imagePresetNoImage')) : null,
          imageUrl ? h('div', { className: 'pan-hint' }, `${imageName}${imagePath ? ` · ${imagePath}` : ''}`) : null,
          h('div', { className: 'pan-grid2' },
            h('label', { style: { display: 'flex', flexDirection: 'column', gap: '4px' } }, t('imagePresetFieldId'),
              h('input', { className: 'pan-input', value: form.id, placeholder: 'my-board', onChange: (e) => setForm(f => ({ ...f, id: e.target.value })) })),
            h('label', { style: { display: 'flex', flexDirection: 'column', gap: '4px' } }, t('imagePresetFieldTitle'),
              h('input', { className: 'pan-input', value: form.title, onChange: (e) => setForm(f => ({ ...f, title: e.target.value })) })),
          ),
          h('label', { style: { display: 'flex', flexDirection: 'column', gap: '4px' } }, t('imagePresetFieldDesc'),
            h('input', { className: 'pan-input', value: form.description, onChange: (e) => setForm(f => ({ ...f, description: e.target.value })) })),
          h('label', { style: { display: 'flex', flexDirection: 'column', gap: '4px' } }, t('imagePresetFieldTemplate'),
            h('select', { className: 'pan-select', value: form.extension, onChange: (e) => setForm(f => ({ ...f, extension: e.target.value })) },
              extList.map(ex => h('option', { key: ex.id, value: ex.id }, ex.base ? `${ex.name}（基础模板）` : `${ex.name}（${ex.id}）`)))),
          h('div', { className: 'pan-row' },
            h('button', { className: 'pan-btn primary', disabled: busy || !imageUrl, onClick: () => { void createBoard() } }, busy ? t('imagePresetCreating') : t('imagePresetCreate'))),
          status ? h('p', { className: 'pan-hint', style: { whiteSpace: 'pre-wrap', margin: 0 } }, status) : null,
        )
      }
      return ImagePresetPanel
    }

    function apply(ctx) {
      const locale = ctx.get('locale')
      let translate = (key, values) => fill(DICT_ZH[key] ?? key, values)
      if (locale !== undefined && locale !== null
        && typeof locale.register === 'function' && typeof locale.bind === 'function') {
        ctx.effect(() => {
          const disposers = Object.entries(DICTIONARY).map(([localeId, dict]) => locale.register(NS, localeId, dict))
          return () => { for (const dispose of disposers) dispose() }
        }, 'plane-annot: dictionaries')
        translate = (key, values) => {
          const bound = locale.bind(NS)(key)
          const template = typeof bound === 'string' && bound !== '' && bound !== key ? bound : (DICT_ZH[key] ?? key)
          return fill(template, values)
        }
      }
      const Page = createPage({ t: translate })
      const GraphPage = createGraphPage({ t: translate })

      ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist',
        id: PANEL_ID,
        order: 14,
        label: () => translate('trigger'),
        locale: NS,
      }, PanelIcon)), 'plane-annot: sidebar entry')

      ctx.effect(() => ctx.slots.inject('main', () => ctx.slots.register({
        name: 'main',
        key: PANEL_ID,
        locale: NS,
      }, Page)), 'plane-annot: main page')

      ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist',
        id: GRAPH_PANEL_ID,
        order: 15,
        label: () => translate('triggerGraph'),
        locale: NS,
      }, GraphIcon)), 'plane-annot: graph sidebar entry')

      ctx.effect(() => ctx.slots.inject('main', () => ctx.slots.register({
        name: 'main',
        key: GRAPH_PANEL_ID,
        locale: NS,
      }, GraphPage)), 'plane-annot: graph page')

      // optional integration: right-side image-preset panel + image context menu (only when the host provides these services)
      try {
        const ImagePresetPanel = createImagePresetPanel({ t: translate })
        const TAB_ID = 'dsh-plane-annot/image-preset'
        const TAB_KIND = 'plane-annot-image-preset'
        if (typeof ctx.inject === 'function') {
          ctx.inject(['contextMenus', 'sidebarRightTabs', 'sidebarRight'], (scope) => {
            if (scope.sidebarRightTabs && scope.slots) {
              scope.effect(() => scope.sidebarRightTabs.register({
                id: TAB_ID, kind: TAB_KIND, multiple: true, keepMounted: false,
                title: () => translate('imagePresetTabTitle'),
              }), 'plane-annot: image preset tab type')
              scope.effect(() => scope.slots.inject('sidebar.right.pane.tab', () => scope.slots.register({
                name: 'sidebar.right.pane.tab', key: TAB_ID, locale: NS,
              }, ImagePresetPanel)), 'plane-annot: image preset tab body')
            }
            if (scope.contextMenus && scope.sidebarRight) {
              scope.effect(() => scope.contextMenus.register({
                id: 'dsh-plane-annot.image-preset', target: 'image', order: 150,
                resolve(target) {
                  return [{
                    id: 'new-board-from-image',
                    label: translate('imagePresetMenu'),
                    run: () => {
                      scope.sidebarRight.openTab(TAB_KIND, {
                        params: {
                          url: target?.url, name: target?.name, mediaType: target?.mediaType,
                          path: target?.path, sessionId: target?.sessionId,
                        },
                      })
                    },
                  }]
                },
              }), 'plane-annot: image context menu')
            }
          })
        }
      } catch { /* optional right-side/image integration unavailable in this host */ }
    }

    return { inject: ['slots', 'locale'], apply }
  },
})
