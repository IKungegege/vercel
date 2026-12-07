<template>
  <div class="history-page">
    <div class="history-container">
      <!-- 顶部 -->
      <div class="page-header">
        <div class="header-left">
          <el-button :icon="ArrowLeft" text @click="$router.push('/')">返回编辑</el-button>
          <h2 class="page-title">历史记录</h2>
        </div>
        <el-button :icon="Refresh" @click="loadList" :loading="loading">刷新</el-button>
      </div>

      <!-- 空状态 -->
      <div v-if="!loading && list.length === 0" class="empty-state">
        <el-empty description="暂无历史记录" />
      </div>

      <!-- 列表 -->
      <el-table v-else :data="list" border stripe style="width: 100%" v-loading="loading">
        <el-table-column prop="id" label="ID" width="170">
          <template #default="{ row }">
            {{ row.id }}
          </template>
        </el-table-column>
        <el-table-column prop="title" label="标题" min-width="200">
          <template #default="{ row }">
            {{ row.title }}
          </template>
        </el-table-column>
        <el-table-column prop="createdAt" label="创建时间" width="200">
          <template #default="{ row }">
            {{ formatTime(row.createdAt) }}
          </template>
        </el-table-column>
        <el-table-column label="二维码" width="100" align="center">
          <template #default="{ row }">
            <el-image
              v-if="qrCache[row.id]"
              :src="qrCache[row.id]"
              :preview-src-list="[qrCache[row.id]]"
              :initial-index="0"
              :z-index="99999"
              preview-teleported
              class="qr-thumb"
              fit="cover"
            />
            <span v-else class="no-img">生成中</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="260" fixed="right">
          <template #default="{ row }">
            <el-button size="small" type="primary" text @click="viewDetail(row)">查看详情</el-button>
            <el-button size="small" type="success" text @click="viewQr(row)">大图</el-button>
            <el-button size="small" type="warning" text @click="downloadQr(row)">下载</el-button>
            <el-popconfirm title="确认删除该条记录？" @confirm="deleteItem(row)">
              <template #reference>
                <el-button size="small" type="danger" text>删除</el-button>
              </template>
            </el-popconfirm>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <!-- 详情弹窗 -->
    <el-dialog v-model="detailVisible" title="详情预览" width="600px">
      <div v-if="detailLoading" class="dialog-loading">加载中...</div>
      <template v-else-if="detailData">
        <div v-if="detailData.t" class="detail-title">{{ detailData.t }}</div>
        <div v-if="(detailData.l || []).length" class="detail-kv">
          <div v-for="(item, i) in detailData.l" :key="i" class="kv-row">
            <span class="kv-label">{{ item[0] }}</span>
            <span class="kv-value">{{ item[1] }}</span>
          </div>
        </div>
        <template v-if="(detailData.c || []).length && (detailData.r || []).length">
          <div class="detail-subtitle">产品列表</div>
          <el-table :data="detailData.r" border size="small">
            <el-table-column
              v-for="(col, ci) in detailData.c"
              :key="ci"
              :label="col"
              :prop="`__c${ci}`"
            >
              <template #default="{ row }">
                {{ row[ci] }}
              </template>
            </el-table-column>
          </el-table>
        </template>
      </template>
      <div v-else class="dialog-error">加载失败</div>
      <template #footer>
        <el-button @click="detailVisible = false">关闭</el-button>
      </template>
    </el-dialog>

    <!-- 二维码大图弹窗 -->
    <el-dialog v-model="qrVisible" title="二维码" width="400px" align-center>
      <div class="qr-big-wrap">
        <img v-if="currentQrDataUrl" :src="currentQrDataUrl" class="qr-big" />
      </div>
      <template #footer>
        <el-button @click="qrVisible = false">关闭</el-button>
        <el-button type="primary" @click="downloadQr">下载</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { ArrowLeft, Refresh } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import QRCode from 'qrcode'

interface HistoryItem {
  id: string
  title: string
  createdAt: string
}

const loading = ref(false)
const list = ref<HistoryItem[]>([])

// 二维码缓存（id -> dataURL）
const qrCache = ref<Record<string, string>>({})

// 详情
const detailVisible = ref(false)
const detailLoading = ref(false)
const detailData = ref<any>(null)

// 二维码大图
const qrVisible = ref(false)
const currentQrId = ref('')
const currentQrDataUrl = computed(() => qrCache.value[currentQrId.value] || '')

function formatTime(iso: string) {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number) => n.toString().padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

async function genQrUrl(id: string): Promise<string> {
  const url = window.location.origin + '/#/detail?id=' + id
  return QRCode.toDataURL(url, { width: 500, margin: 1, errorCorrectionLevel: 'H' })
}

async function loadList() {
  loading.value = true
  try {
    const res = await fetch('/api/list')
    if (res.ok) {
      list.value = await res.json()
      // 为每条记录生成二维码（并行）
      await Promise.all(list.value.map(async (item) => {
        if (!qrCache.value[item.id]) {
          try {
            qrCache.value[item.id] = await genQrUrl(item.id)
          } catch {}
        }
      }))
    }
  } catch (err) {
    ElMessage.error('加载失败')
  } finally {
    loading.value = false
  }
}

async function viewDetail(row: HistoryItem) {
  detailVisible.value = true
  detailLoading.value = true
  detailData.value = null
  try {
    const res = await fetch(`/api/data/${row.id}`)
    if (res.ok) {
      detailData.value = await res.json()
    }
  } catch (err) {
    detailData.value = null
  } finally {
    detailLoading.value = false
  }
}

async function viewQr(row: HistoryItem) {
  currentQrId.value = row.id
  // 确保二维码已生成
  if (!qrCache.value[row.id]) {
    try {
      qrCache.value[row.id] = await genQrUrl(row.id)
    } catch {}
  }
  qrVisible.value = true
}

async function downloadQr(row?: HistoryItem) {
  const id = row?.id || currentQrId.value
  if (!id) return
  // 确保二维码已生成
  if (!qrCache.value[id]) {
    try {
      qrCache.value[id] = await genQrUrl(id)
    } catch { return }
  }
  const link = document.createElement('a')
  link.href = qrCache.value[id]
  link.download = `qrcode_${id}.png`
  link.click()
}

async function deleteItem(row: HistoryItem) {
  try {
    const res = await fetch(`/api/data/${row.id}`, { method: 'DELETE' })
    if (res.ok) {
      ElMessage.success('已删除')
      loadList()
    }
  } catch (err) {
    ElMessage.error('删除失败')
  }
}

onMounted(loadList)
</script>

<style scoped>
.history-page {
  min-height: 100vh;
  padding: 24px;
}

.history-container {
  max-width: 1200px;
  margin: 0 auto;
  background: #fff;
  border-radius: 8px;
  padding: 24px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.page-title {
  font-size: 18px;
  font-weight: 600;
  color: #303133;
  margin: 0;
}

.qr-thumb {
  width: 40px;
  height: 40px;
  border-radius: 4px;
  border: 1px solid #ebeef5;
  cursor: pointer;
}

.no-img {
  color: #c0c4cc;
  font-size: 12px;
}

.empty-state {
  padding: 60px 0;
}

/* 详情弹窗 */
.dialog-loading,
.dialog-error {
  text-align: center;
  padding: 40px 0;
  color: #909399;
}

.detail-title {
  text-align: center;
  font-size: 18px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid #ebeef5;
}

.detail-kv {
  border: 1px solid #ebeef5;
  border-radius: 4px;
  margin-bottom: 16px;
}

.kv-row {
  display: flex;
  padding: 10px 14px;
  border-bottom: 1px solid #ebeef5;
  font-size: 13px;
}

.kv-row:last-child {
  border-bottom: none;
}

.kv-label {
  width: 140px;
  color: #909399;
}

.kv-value {
  flex: 1;
  color: #303133;
  text-align: right;
}

.detail-subtitle {
  font-size: 14px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 8px;
  padding-left: 8px;
  border-left: 3px solid #409eff;
}

/* 二维码大图 */
.qr-big-wrap {
  display: flex;
  justify-content: center;
  padding: 20px 0;
}

.qr-big {
  width: 280px;
  height: 280px;
  border: 1px solid #ebeef5;
  border-radius: 6px;
}

/* ===== 移动端适配 ===== */
@media (max-width: 768px) {
  .history-page {
    padding: 0;
  }
  .history-container {
    border-radius: 0;
    padding: 12px;
    box-shadow: none;
  }
  .page-header {
    flex-wrap: wrap;
    gap: 8px;
  }
  .page-title {
    font-size: 16px;
  }
  .el-table {
    font-size: 12px;
  }
  .kv-row {
    flex-direction: column;
    gap: 2px;
    padding: 10px 12px;
  }
  .kv-label {
    width: auto;
    font-size: 12px;
  }
  .kv-value {
    text-align: left;
    font-size: 14px;
    font-weight: 500;
  }
  .qr-big {
    width: 240px;
    height: 240px;
  }
}
</style>
