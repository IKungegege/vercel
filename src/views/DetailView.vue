<template>
  <div class="detail-page">
    <div class="detail-card">
      <!-- 加载中 -->
      <div v-if="loading" class="loading-tip">加载中...</div>

      <!-- 错误 -->
      <div v-else-if="errorMsg" class="error-tip">{{ errorMsg }}</div>

      <!-- 正常展示 -->
      <template v-else>
        <!-- 产品标题 -->
        <div v-if="title" class="detail-title">{{ title }}</div>

        <!-- 产品主图（首要展示） -->
        <div v-if="productImages.length" class="product-images">
          <el-image
            v-for="(img, i) in productImages"
            :key="i"
            :src="img"
            class="product-img"
            :preview-src-list="productImages"
            :initial-index="i"
            fit="cover"
            preview-teleported
            :z-index="99999"
          />
        </div>

        <!-- 产品详情 -->
        <div v-if="productDetail.length" class="section-block">
          <div class="section-bar">产品详情</div>
          <div class="detail-content">
            <div v-for="(item, index) in productDetail" :key="index" class="detail-row">
              <div class="row-label">{{ item.label }}</div>
              <div class="row-value">{{ item.value }}</div>
            </div>
          </div>
        </div>

        <!-- 企业信息 -->
        <div v-if="companyInfo.length" class="section-block">
          <div class="section-bar">企业信息</div>
          <div class="detail-content">
            <div v-for="(item, index) in companyInfo" :key="index" class="detail-row">
              <div class="row-label">{{ item.label }}</div>
              <div class="row-value">{{ item.value }}</div>
            </div>
          </div>
        </div>

        <!-- 兼容旧数据：通用详情区 -->
        <div v-if="legacyInfo.length && !productDetail.length && !companyInfo.length" class="section-block">
          <div class="detail-content">
            <div v-for="(item, index) in legacyInfo" :key="index" class="detail-row">
              <div class="row-label">{{ item.label }}</div>
              <div class="row-value">{{ item.value }}</div>
            </div>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()

const loading = ref(true)
const title = ref('')
const productImages = ref<string[]>([])
const productDetail = ref<{ label: string; value: string }[]>([])
const companyInfo = ref<{ label: string; value: string }[]>([])
// 兼容旧格式
const legacyInfo = ref<{ label: string; value: string }[]>([])
const errorMsg = ref('')

async function loadData() {
  try {
    const id = route.query.id as string
    if (id) {
      const res = await fetch(`/api/data/${id}`)
      if (!res.ok) {
        errorMsg.value = res.status === 404 ? '数据不存在' : '加载失败: ' + res.status
        return
      }
      applyData(await res.json())
      return
    }

    const compressed = (route.query.d as string) || (route.query.data as string)
    if (compressed) {
      const LZString = (await import('lz-string')).default
      const jsonStr = LZString.decompressFromEncodedURIComponent(compressed)
      if (!jsonStr) { errorMsg.value = '数据解压失败'; return }
      applyData(JSON.parse(jsonStr))
      return
    }
    errorMsg.value = '无效的链接'
  } catch (e) {
    errorMsg.value = '加载失败：' + (e as Error).message
  } finally {
    loading.value = false
  }
}

function toKV(list: any[]): { label: string; value: string }[] {
  return list.map((i: any) => {
    if (Array.isArray(i)) return { label: i[0] || '', value: i[1] || '' }
    return { label: i.label || '', value: i.value || '' }
  })
}

function applyData(data: any) {
  title.value = data.t || data.title || ''
  // 产品主图（新字段 pm）
  productImages.value = Array.isArray(data.pm) ? data.pm : []
  // 产品详情（新字段 pd）
  productDetail.value = Array.isArray(data.pd) ? toKV(data.pd) : []
  // 企业信息（新字段 ci）
  companyInfo.value = Array.isArray(data.ci) ? toKV(data.ci) : []
  // 兼容旧数据：l + c/r 格式
  if (!productDetail.value.length && !companyInfo.value.length) {
    if (Array.isArray(data.l)) legacyInfo.value = toKV(data.l)
  }
}

loadData()
</script>

<style scoped>
.detail-page {
  min-height: 100vh;
  padding: 20px;
  background: #f5f7fa;
  display: flex;
  justify-content: center;
}
.detail-card {
  width: 100%;
  max-width: 720px;
  background: #fff;
  border-radius: 8px;
  padding: 24px;
  box-shadow: 0 2px 12px rgba(0,0,0,.08);
}
.detail-title {
  text-align: center;
  font-size: 20px;
  font-weight: 600;
  margin-bottom: 20px;
  color: #303133;
}
.product-images {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 20px;
}
.product-img {
  width: calc(33.33% - 7px);
  min-width: 140px;
  height: 200px;
  border-radius: 6px;
  border: 1px solid #ebeef5;
  cursor: zoom-in;
}
.section-block { margin-bottom: 16px; }
.section-bar {
  font-size: 15px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 10px;
  padding-left: 10px;
  border-left: 3px solid #409eff;
}
.detail-content {
  border: 1px solid #ebeef5;
  border-radius: 6px;
  overflow: hidden;
}
.detail-row {
  display: flex;
  padding: 12px 16px;
  border-bottom: 1px solid #ebeef5;
}
.detail-row:last-child { border-bottom: none; }
.row-label {
  width: 120px;
  flex-shrink: 0;
  color: #909399;
  font-size: 14px;
}
.row-value {
  flex: 1;
  color: #303133;
  font-size: 14px;
  text-align: right;
  word-break: break-all;
}
.loading-tip, .error-tip {
  text-align: center;
  padding: 60px 0;
  color: #909399;
  font-size: 14px;
}
.error-tip {
  background: #fef0f0;
  color: #f56c6c;
  border-radius: 6px;
}

/* ===== 移动端 ===== */
@media (max-width: 768px) {
  .detail-page { padding: 0; }
  .detail-card { border-radius: 0; padding: 16px; box-shadow: none; max-width: 100%; }
  .detail-title { font-size: 17px; margin-bottom: 16px; }
  .product-images { gap: 6px; margin-bottom: 16px; }
  .product-img { width: calc(33.33% - 4px); min-width: 90px; height: 140px; }
  .section-bar { font-size: 14px; margin-bottom: 8px; }
  .detail-row { flex-direction: column; padding: 10px 12px; gap: 2px; }
  .row-label { width: auto; font-size: 12px; color: #909399; }
  .row-value { text-align: left; font-size: 14px; font-weight: 500; }
}
</style>
