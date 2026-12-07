<template>
  <div class="editor-page">
    <div class="editor-container">
      <!-- 顶部工具栏 -->
      <div class="toolbar">
        <div class="toolbar-left">
          <el-input
            v-model="pageTitle"
            placeholder="请输入产品名称"
            class="title-input"
          />
        </div>
        <div class="toolbar-right">
          <el-button v-if="false" :icon="Clock" @click="$router.push('/history')">历史记录</el-button>
          <el-button type="success" :icon="Download" @click="generateImage">生成图片</el-button>
        </div>
      </div>

      <!-- ===== 产品主图 ===== -->
      <div class="detail-form-section">
        <div class="section-header">
          <span class="section-title">产品主图</span>
          <span class="section-hint">（建议上传 1~3 张，首图为首屏展示）</span>
        </div>
        <el-upload
          :show-file-list="false"
          :auto-upload="false"
          accept="image/*"
          :on-change="handleProductImages"
          multiple
        >
          <div class="image-grid">
            <div v-for="(img, i) in productImages" :key="i" class="image-card">
              <img :src="img" class="image-card-img" />
              <el-icon class="image-card-del" :icon="Delete" @click.stop="productImages.splice(i,1)" />
            </div>
            <div class="image-card add" v-if="productImages.length < 6">
              <el-icon class="image-card-add" :icon="Plus" />
              <span>上传</span>
            </div>
          </div>
        </el-upload>
      </div>

      <!-- ===== 产品详情 ===== -->
      <div class="detail-form-section">
        <div class="section-header">
          <span class="section-title">产品详情</span>
          <el-button type="primary" :icon="Plus" size="small" @click="addProductItem">新增</el-button>
        </div>
        <el-form label-width="100px" label-position="right" class="detail-form">
          <div
            v-for="(item, index) in productDetailList"
            :key="'p'+item.id"
            class="detail-form-row"
          >
            <el-form-item label="字段名">
              <el-input v-model="item.label" placeholder="如：产品规格" size="small" />
            </el-form-item>
            <el-form-item label="字段值">
              <el-input v-model="item.value" placeholder="如：600*200*200" size="small" />
            </el-form-item>
            <el-button
              :icon="Delete" size="small" type="danger" text
              @click="productDetailList.splice(index, 1)"
              class="delete-btn"
            />
          </div>
        </el-form>
      </div>

      <!-- ===== 企业信息 ===== -->
      <div class="detail-form-section">
        <div class="section-header">
          <span class="section-title">企业信息</span>
          <el-button type="primary" :icon="Plus" size="small" @click="addCompanyItem">新增</el-button>
        </div>
        <el-form label-width="100px" label-position="right" class="detail-form">
          <div
            v-for="(item, index) in companyInfoList"
            :key="'c'+item.id"
            class="detail-form-row"
          >
            <el-form-item label="字段名">
              <el-input v-model="item.label" placeholder="如：企业名称" size="small" />
            </el-form-item>
            <el-form-item label="字段值">
              <el-input v-model="item.value" placeholder="如：东莞市东望..." size="small" />
            </el-form-item>
            <el-button
              :icon="Delete" size="small" type="danger" text
              @click="companyInfoList.splice(index, 1)"
              class="delete-btn"
            />
          </div>
        </el-form>
      </div>

    </div>

    <!-- 图片预览弹窗 -->
    <el-dialog v-model="previewVisible" title="图片预览" width="600px">
      <div class="preview-content">
        <img v-if="previewImgUrl" :src="previewImgUrl" class="preview-img" />
        <div v-else class="loading-tip">正在生成图片...</div>
      </div>
      <template #footer>
        <el-button @click="previewVisible = false">关闭</el-button>
        <el-button type="primary" @click="downloadImage">下载图片</el-button>
      </template>
    </el-dialog>

    <!-- 隐藏的图片模板（用于html2canvas渲染） -->
    <div ref="exportContainer" class="export-container">
      <!-- 标题 -->
      <div class="export-title">{{ pageTitle }}</div>

      <!-- 产品主图 -->
      <div v-if="productImages.length" class="export-images">
        <img
          v-for="(img, i) in productImages.slice(0,3)"
          :key="i" :src="img" class="export-main-img"
        />
      </div>

      <!-- 二维码区域 -->
      <div class="export-qrcode-section">
        <div class="qrcode-label">建筑材料标识二维码</div>
        <div class="qrcode-wrapper">
          <img ref="qrcodeImg" class="qrcode-img" />
        </div>
      </div>

      <!-- 产品详情 -->
      <div class="export-section-title">产品详情</div>
      <div class="export-info-section">
        <div v-for="(item, i) in productDetailList.filter(i=>i.label)" :key="'p'+i" class="export-info-row">
          <div class="info-label">{{ item.label }}</div>
          <div class="info-value">{{ item.value }}</div>
        </div>
      </div>

      <!-- 企业信息 -->
      <div class="export-section-title">企业信息</div>
      <div class="export-info-section">
        <div v-for="(item, i) in companyInfoList.filter(i=>i.label)" :key="'c'+i" class="export-info-row">
          <div class="info-label">{{ item.label }}</div>
          <div class="info-value">{{ item.value }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, nextTick } from 'vue'
import { Plus, Delete, Download, Clock } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import QRCode from 'qrcode'
import html2canvas from 'html2canvas'

interface KVItem { id: number; label: string; value: string }

// 页面标题
const pageTitle = ref('蒸压加气混凝土砌块')

// ===== 产品主图（多张，Base64） =====
const productImages = ref<string[]>([])

async function handleProductImages(file: any) {
  const raw = file.raw as File
  if (!raw?.type?.startsWith('image/')) {
    ElMessage.warning('请选择图片文件')
    return
  }
  if (raw.size > 5 * 1024 * 1024) { ElMessage.warning('图片不能超过 5MB'); return }
  const b64 = await fileToCompressedBase64(raw, 900, 0.82)
  productImages.value.push(b64)
}

// File → Base64（缩到最大边 900px，JPEG 0.82）
function fileToCompressedBase64(file: File, max = 900, quality = 0.82): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        let { width, height } = img
        if (width > max || height > max) {
          if (width > height) { height = Math.round(height * max / width); width = max }
          else { width = Math.round(width * max / height); height = max }
        }
        const canvas = document.createElement('canvas')
        canvas.width = width; canvas.height = height
        const ctx = canvas.getContext('2d')!
        ctx.drawImage(img, 0, 0, width, height)
        resolve(canvas.toDataURL('image/jpeg', quality))
      }
      img.src = reader.result as string
    }
    reader.readAsDataURL(file)
  })
}

// ===== 产品详情 =====
let pCounter = 1
const productDetailList = reactive<KVItem[]>([
  { id: pCounter++, label: '产品类别', value: '墙体材料_砌块类' },
  { id: pCounter++, label: '产品名称', value: '蒸压加气混凝土砌块' },
  { id: pCounter++, label: '产品规格', value: '600*200*200' },
  { id: pCounter++, label: '产品等级', value: 'Ⅱ型 / A5.0 / B07' },
  { id: pCounter++, label: '供货单号', value: 'QT82261M20260813005' },
  { id: pCounter++, label: '产品批次', value: '1398' }
])
function addProductItem() { productDetailList.push({ id: pCounter++, label: '', value: '' }) }

// ===== 企业信息 =====
let cCounter = 1
const companyInfoList = reactive<KVItem[]>([
  { id: cCounter++, label: '企业名称', value: '东莞市东望新型建材有限公司' },
  { id: cCounter++, label: '企业地址', value: '广东省东莞市东坑镇' },
  { id: cCounter++, label: '发货时间', value: '2026-08-13' }
])
function addCompanyItem() { companyInfoList.push({ id: cCounter++, label: '', value: '' }) }

// ===== 图片生成 =====
const previewVisible = ref(false)
const previewImgUrl = ref('')
const generating = ref(false)
const exportContainer = ref<HTMLElement | null>(null)
const qrcodeImg = ref<HTMLImageElement | null>(null)

// 组装要存到后端的数据
function buildPayload() {
  return {
    t: pageTitle.value,
    pm: productImages.value,
    pd: productDetailList.filter(i => i.label?.trim()).map(({ label, value }) => [label, value]),
    ci: companyInfoList.filter(i => i.label?.trim()).map(({ label, value }) => [label, value])
  }
}

// 存到后端，返回 id
async function saveToServer(): Promise<string> {
  const res = await fetch('/api/save', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: buildPayload() })
  })
  if (!res.ok) throw new Error('保存失败: ' + res.status)
  const json = await res.json()
  return json.id
}

// 生成图片（先存后端 → 拿 id → 拼 URL → 生成二维码 → html2canvas → 预览）
async function generateImage() {
  generating.value = true
  previewImgUrl.value = ''
  previewVisible.value = true
  try {
    const id = await saveToServer()
    const baseUrl = window.location.origin
    const scanUrl = `${baseUrl}/#/detail?id=${id}`
    const qrDataUrl = await QRCode.toDataURL(scanUrl, { margin: 2, width: 200, errorCorrectionLevel: 'H' })
    if (qrcodeImg.value) qrcodeImg.value.src = qrDataUrl
    await nextTick()
    const canvas = await html2canvas(exportContainer.value!, { backgroundColor: '#ffffff', scale: 2 })
    previewImgUrl.value = canvas.toDataURL('image/png')
  } catch (e) {
    console.error(e)
    ElMessage.error('生成失败：' + (e as Error).message)
    previewVisible.value = false
  } finally {
    generating.value = false
  }
}

function downloadImage() {
  if (!previewImgUrl.value) return
  const a = document.createElement('a')
  a.href = previewImgUrl.value
  a.download = `${pageTitle.value || '产品'}-${Date.now()}.png`
  a.click()
}
</script>

<style scoped>
.editor-page {
  min-height: 100vh;
  padding: 20px;
  background: #f5f7fa;
  display: flex;
  justify-content: center;
}
.editor-container {
  width: 100%;
  max-width: 960px;
  background: #fff;
  border-radius: 8px;
  padding: 24px;
  box-shadow: 0 2px 12px rgba(0,0,0,.08);
}
.toolbar {
  display: flex;
  gap: 12px;
  align-items: center;
  margin-bottom: 20px;
}
.toolbar-left { flex: 1; }
.title-input { width: 100%; }
.toolbar-right { display: flex; gap: 8px; }

.detail-form-section {
  border: 1px solid #ebeef5;
  border-radius: 6px;
  padding: 16px;
  margin-bottom: 16px;
  background: #fafbfc;
}
.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}
.section-title {
  font-size: 15px;
  font-weight: 600;
  color: #303133;
  border-left: 3px solid #409eff;
  padding-left: 10px;
}
.section-hint {
  font-size: 12px;
  color: #909399;
  margin-left: 8px;
}

.detail-form {
  margin-top: 8px;
}
.detail-form-row {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  margin-bottom: 6px;
}
.delete-btn { margin-top: 4px; }

/* 图片网格 */
.image-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.image-card {
  width: 100px;
  height: 100px;
  border-radius: 6px;
  overflow: hidden;
  position: relative;
  border: 1px dashed #dcdfe6;
  background: #fff;
}
.image-card-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.image-card-del {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 22px; height: 22px;
  border-radius: 50%;
  background: rgba(0,0,0,.5);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  cursor: pointer;
}
.image-card.add {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #c0c4cc;
  cursor: pointer;
}
.image-card.add:hover {
  border-color: #409eff;
  color: #409eff;
  background: #ecf5ff;
}
.image-card-add { font-size: 22px; margin-bottom: 4px; }

/* ===== 隐藏的导出模板（供 html2canvas 截取）===== */
.export-container {
  position: fixed;
  left: -9999px;
  top: 0;
  width: 600px;
  background: #ffffff;
  padding: 30px;
  font-size: 14px;
  color: #303133;
}
.export-title {
  text-align: center;
  font-size: 22px;
  font-weight: 600;
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 2px solid #303133;
}
.export-images {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}
.export-main-img {
  width: 170px;
  height: 170px;
  object-fit: cover;
  border-radius: 4px;
  border: 1px solid #ebeef5;
}
.export-qrcode-section {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  background: #fafafa;
  border-radius: 6px;
  margin-bottom: 16px;
}
.qrcode-label { font-size: 16px; color: #606266; }
.qrcode-wrapper { background: #fff; padding: 8px; border-radius: 4px; }
.qrcode-img { width: 160px; height: 160px; display: block; }

.export-section-title {
  font-size: 15px;
  font-weight: 600;
  color: #303133;
  margin: 12px 0 6px;
  padding-left: 8px;
  border-left: 3px solid #409eff;
}
.export-info-section {
  border: 1px solid #ebeef5;
  border-radius: 6px;
  overflow: hidden;
}
.export-info-row {
  display: flex;
  border-bottom: 1px solid #ebeef5;
}
.export-info-row:last-child { border-bottom: none; }
.info-label {
  width: 140px;
  padding: 10px 14px;
  background: #fafafa;
  color: #909399;
  border-right: 1px solid #ebeef5;
  flex-shrink: 0;
  font-size: 13px;
}
.info-value {
  flex: 1;
  padding: 10px 14px;
  color: #303133;
  font-size: 13px;
}

/* ===== 预览弹窗 ===== */
.preview-content {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 200px;
}
.preview-img {
  max-width: 100%;
  border: 1px solid #ebeef5;
  border-radius: 4px;
}
.loading-tip { color: #909399; font-size: 14px; }

/* ===== 移动端适配 ===== */
@media (max-width: 768px) {
  .editor-page { padding: 0; }
  .editor-container { border-radius: 0; padding: 12px; box-shadow: none; }
  .toolbar { flex-wrap: wrap; gap: 8px; }
  .toolbar-left, .toolbar-right { width: 100%; }
  .detail-form-row { flex-wrap: wrap; gap: 0; padding-bottom: 28px; margin-bottom: 8px; border-bottom: 1px dashed #ebeef5; position: relative; }
  .detail-form-row:last-child { border-bottom: none; padding-bottom: 0; }
  .detail-form-row :deep(.el-form-item) { width: 100% !important; margin-bottom: 8px; }
  .detail-form-row :deep(.el-form-item__label) { float: none; text-align: left !important; width: auto !important; margin-bottom: 2px; padding-right: 0; }
  .detail-form-row :deep(.el-form-item__content) { margin-left: 0 !important; width: 100%; }
  .delete-btn { position: absolute; right: 0; bottom: 0; margin-top: 0; }
  .image-card { width: 80px; height: 80px; }
}
</style>
