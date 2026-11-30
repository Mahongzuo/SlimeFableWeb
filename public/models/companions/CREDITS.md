# 凝露港伙伴、森林与临水小院

下列动物、成年鸡鸭、红杉及湿地植物由 **vinish.dev** 制作，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。本地模型经过网格焊接、网格简化与冗余数据清理，动物保留作者动作，远景使用第二档简化；缩略图来自作者模型目录。原始英文名及署名亦保存在 GLB 的 asset.copyright 中。

橘猫和垂耳兔的近远景 GLB 另调整了眼球尺寸、眼部嵌入深度和反光材质。调整脚本为 `scripts/fix-companion-eyes.py`。

- [cats](https://vinish.dev/free-3d-models/cats)　orange-tabby
- [dogs](https://vinish.dev/free-3d-models/dogs)　golden-retriever
- [chickens-ducks-and-geese](https://vinish.dev/free-3d-models/chickens-ducks-and-geese)　chick, duckling, hen, pekin-duck
- [rabbits-mice-and-squirrels](https://vinish.dev/free-3d-models/rabbits-mice-and-squirrels)　lop-eared-rabbit, hamster, guinea-pig, hedgehog, chipmunk
- [parrots-and-tropical-birds](https://vinish.dev/free-3d-models/parrots-and-tropical-birds)　budgerigar
- [animals](https://vinish.dev/free-3d-models/animals)　bear
- [deer-elk-and-moose](https://vinish.dev/free-3d-models/deer-elk-and-moose)　bull-moose
- [eagles-hawks-and-owls](https://vinish.dev/free-3d-models/eagles-hawks-and-owls)　great-horned-owl, golden-eagle
- [wildlife](https://vinish.dev/free-3d-models/wildlife)　zebra
- [safari-animals](https://vinish.dev/free-3d-models/safari-animals)　thomsons-gazelle, warthog
- [water-birds](https://vinish.dev/free-3d-models/water-birds)　grey-heron, great-crested-grebe, mute-swan
- [birds](https://vinish.dev/free-3d-models/birds)　house-sparrow
- [farm-animals](https://vinish.dev/free-3d-models/farm-animals)　goat
- [conifers](https://vinish.dev/free-3d-models/conifers)　redwood-tree
- [grass-and-ground-cover](https://vinish.dev/free-3d-models/grass-and-ground-cover)　reeds, cattails, moss-patch, grass-tuft, tall-grass, meadow-patch

自宅整栋取自 [Joan Tieu · Ancient Chinese Pottery | DAE Villages](https://sketchfab.com/3d-models/ancient-chinese-pottery-dae-villages-04337ff5619b435eaeb606a563e9b481)，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。从 [Objaverse 公开 GLB](https://huggingface.co/datasets/allenai/objaverse/blob/main/glbs/000-032/04337ff5619b435eaeb606a563e9b481.glb) 提取整栋房屋、月门、手绘瓦面、藤叶、廊栏及陶器。适配一楼四室与门洞，降低屋顶陶饰高度，保留原画 UV 并轻调饱和度，改造为本地金属粗糙度材质。转换脚本为 `scripts/import-companion-residence.py`。

院中梅树、牡丹、盆景和石凳，屋内书案、文房、画屏、坐垫、卷架、茶盘与绢灯出自 [3DAssets.dev · Imperial China Palace and Garden](https://3dassets.dev/packs/imperial-china-palace-and-garden)，采用 [CC0](https://creativecommons.org/publicdomain/zero/1.0/)。本项目调整比例和摆位，制作室内分隔、织毯、门扇、食盆和软窝。

床、茶桌、木椅、书架、斗柜、厨台与床边柜来自 [Quaternius · Ultimate House Interior Pack](https://quaternius.com/packs/ultimatehomeinterior.html)，采用 [CC0](https://creativecommons.org/publicdomain/zero/1.0/)。采用 [GLB 格式转换镜像](https://github.com/trebeljahr/quaternius-showcase/tree/main/public/glb/house_interior_pack)，在游戏内调整比例和摆放位置。

卧室陈列查士标 1684 年山水册页，使用克利夫兰艺术博物馆开放馆藏图像并缩小为游戏贴图。[Pleasure in a Mountain Brook · 1955.37.9](https://www.clevelandart.org/art/1955.37.9)

原有水豚等 11 项动物的作者与授权详见 [牧场素材署名](../ranch/NOTICE.md)。

北部五区的八方向远景图集由项目内 18 个模型的正交视图烘焙而成。红杉和新增的 13 种野生动物沿用上列 vinish.dev 署名。小熊猫与锦鸡取自本项目牧场版本，竹与柳取自本地 DreamWorld 植被。图集保留各素材原有授权，另做透明边缘采样与图集打包。[牧场模型来源](../ranch/NOTICE.md)

- 凝露小院（ninglu-courtyard.glb）由玩家为本项目提供。保留原作几何、分件和内嵌色板，游戏等比缩放至 72%，按原配 Godot 碰撞场景转换通行数据。
