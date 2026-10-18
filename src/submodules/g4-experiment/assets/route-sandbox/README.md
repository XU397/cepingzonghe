# 四年级路线沙盘素材

来自用户确认的 A「轻立体交通沙盘」原型（2026-10-18），由内置生图模型根据同一幅参考生成，保留真实透明通道。图片不包含教学距离或路线数据。

- `station.png`：正面南充北站。
- `station-south.png`：独立三分之四视角的南充站。
- `house.png`：小明家。
- `bus-directions.png`：同车型八朝向图片，顺序 E、SE、S、SW、W、NW、N、NE。
- `bus-directions.json`：原图尺寸及各朝向的 Alpha 内容区域；SVG 通过 viewBox 选区，不整体旋转图片。
- `landmark-bounds.json`：建筑图片的实际 Alpha 内容边界与显示尺寸，绘制和标签避让使用同一份素材元数据。

道路、文字和动态位置由模块私有 SVG 组件绘制，距离及连接关系继续来自既有任务声明。原始提示词与生图来源留在本轮设计产物 `g4-map-directions/prototype/SOURCES.md`，未替换其他模块素材。
