import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { productApi } from '../../utils/api';
import { getApiErrorMessage } from '../../utils/apiError';

const emptyTab = () => ({
  data: [],
  // All listings of the tab, whatever is being searched
  totalProducts: 0,
  // Listings that match the current search
  matchCount: 0,
  totalPages: 0,
  currentPage: 1,
  loading: false,
  error: null,
  // The latest page request, so that a slow older answer cannot replace it
  requestId: null,
});

// Initial state
const initialState = {
  liveProducts: emptyTab(),
  draftProducts: emptyTab(),
  allProducts: emptyTab(),
  rejectedProducts: emptyTab(),
  delistProducts: emptyTab(),
  // Admin Review
  pendingProducts: emptyTab(),
  // Single product
  currentProduct: {
    data: null,
    loading: false,
    error: null,
  },
  pendingAdminListingChanges: {
    data: [],
    loading: false,
    error: null,
  },
  // Active tab
  activeTab: 'Live',
  // Refresh trigger
  refreshTrigger: 0,
};

// Async thunks
/** `countOnly` refreshes the number on a tab without loading its listings. */
const createTabThunk = (name, fetcher, label) =>
  createAsyncThunk(
    `products/fetch${name}`,
    async ({ page = 1, type = '', search = '', countOnly = false }, { rejectWithValue }) => {
      try {
        const response = await fetcher({ page, type, search, limit: countOnly ? 1 : undefined });
        return {
          products: response.data?.products || response.data?.product || [],
          totalProducts: response.data?.totalProducts || 0,
          totalPages: response.data?.totalPages || 0,
          currentPage: page,
        };
      } catch (error) {
        return rejectWithValue(getApiErrorMessage(error, `Failed to fetch ${label} products`));
      }
    }
  );

export const fetchLiveProducts = createTabThunk('Live', productApi.getLiveProducts, 'live');
export const fetchDraftProducts = createTabThunk('Draft', productApi.getDraftProducts, 'draft');
export const fetchAllProducts = createTabThunk('All', productApi.getAllProducts, 'all');
export const fetchRejectedProducts = createTabThunk('Rejected', productApi.getRejectedProducts, 'rejected');
export const fetchDelistProducts = createTabThunk('Delist', productApi.getDelistProducts, 'delist');
export const fetchPendingProducts = createTabThunk('Pending', productApi.getPendingProducts, 'pending');

const addTabCases = (builder, thunk, key) => {
  builder
    .addCase(thunk.pending, (state, { meta }) => {
      if (meta.arg.countOnly) return;
      state[key].loading = true;
      state[key].error = null;
      state[key].requestId = meta.requestId;
    })
    .addCase(thunk.fulfilled, (state, { payload, meta }) => {
      const tab = state[key];
      if (!meta.arg.search) tab.totalProducts = payload.totalProducts;
      if (meta.arg.countOnly || tab.requestId !== meta.requestId) return;
      tab.loading = false;
      tab.data = payload.products;
      tab.matchCount = payload.totalProducts;
      tab.totalPages = payload.totalPages;
      tab.currentPage = payload.currentPage;
    })
    .addCase(thunk.rejected, (state, { payload, meta }) => {
      if (meta.arg.countOnly || state[key].requestId !== meta.requestId) return;
      state[key].loading = false;
      state[key].error = payload;
    });
};

export const fetchProductById = createAsyncThunk(
  'products/fetchById',
  async (id, { rejectWithValue }) => {
    try {
      const response = await productApi.getProductById(id);
      return response.data;
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error, 'Failed to fetch product'));
    }
  }
);

export const fetchPendingAdminListingChanges = createAsyncThunk(
  'products/fetchPendingAdminListingChanges',
  async (_, { rejectWithValue }) => {
    try {
      const response = await productApi.getPendingAdminListingChangeRequests();
      return response.data || [];
    } catch (error) {
      return rejectWithValue(
        getApiErrorMessage(error, 'Failed to fetch pending admin listing changes')
      );
    }
  }
);

export const acceptAdminListingChange = createAsyncThunk(
  'products/acceptAdminListingChange',
  async (requestId, { rejectWithValue }) => {
    try {
      const response = await productApi.respondToAdminListingChangeRequest(
        requestId,
        'Accepted'
      );
      return {
        requestId,
        response: response.data,
      };
    } catch (error) {
      return rejectWithValue(
        getApiErrorMessage(error, 'Failed to accept admin listing change')
      );
    }
  }
);

export const rejectAdminListingChange = createAsyncThunk(
  'products/rejectAdminListingChange',
  async (requestId, { rejectWithValue }) => {
    try {
      const response = await productApi.respondToAdminListingChangeRequest(
        requestId,
        'Rejected'
      );
      return {
        requestId,
        response: response.data,
      };
    } catch (error) {
      return rejectWithValue(
        getApiErrorMessage(error, 'Failed to reject admin listing change')
      );
    }
  }
);

export const deleteProduct = createAsyncThunk(
  'products/delete',
  async (id, { rejectWithValue }) => {
    try {
      await productApi.deleteProduct(id);
      return id;
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error, 'Failed to delete product'));
    }
  }
);

export const deleteDraftProduct = createAsyncThunk(
  'products/deleteDraft',
  async (productId, { rejectWithValue }) => {
    try {
      await productApi.deleteDraftProduct(productId);
      return productId;
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error, 'Failed to delete draft'));
    }
  }
);

export const relistProduct = createAsyncThunk(
  'products/relist',
  async (payload, { rejectWithValue }) => {
    try {
      await productApi.relistProduct(payload);
      return payload;
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error, 'Failed to relist'));
    }
  }
);

export const delistProduct = createAsyncThunk(
  'products/delist',
  async (payload, { rejectWithValue }) => {
    try {
      await productApi.relistProduct(payload); // Using the same API endpoint
      return payload;
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error, 'Failed to delist'));
    }
  }
);

// Slice
const productSlice = createSlice({
  name: 'products',
  initialState,
  reducers: {
    setActiveTab: (state, action) => {
      state.activeTab = action.payload;
    },
    triggerRefresh: (state) => {
      state.refreshTrigger += 1;
    },
    clearCurrentProduct: (state) => {
      state.currentProduct = {
        data: null,
        loading: false,
        error: null,
      };
    },
    resetProductState: () => initialState,
  },
  extraReducers: (builder) => {
    addTabCases(builder, fetchLiveProducts, 'liveProducts');
    addTabCases(builder, fetchDraftProducts, 'draftProducts');
    addTabCases(builder, fetchAllProducts, 'allProducts');
    addTabCases(builder, fetchRejectedProducts, 'rejectedProducts');
    addTabCases(builder, fetchDelistProducts, 'delistProducts');
    addTabCases(builder, fetchPendingProducts, 'pendingProducts');

    builder
    // Single product
      .addCase(fetchProductById.pending, (state) => {
        state.currentProduct.loading = true;
        state.currentProduct.error = null;
      })
      .addCase(fetchProductById.fulfilled, (state, action) => {
        state.currentProduct.loading = false;
        state.currentProduct.data = action.payload;
      })
      .addCase(fetchProductById.rejected, (state, action) => {
        state.currentProduct.loading = false;
        state.currentProduct.error = action.payload;
      })
    // Pending admin listing changes
      .addCase(fetchPendingAdminListingChanges.pending, (state) => {
        state.pendingAdminListingChanges.loading = true;
        state.pendingAdminListingChanges.error = null;
      })
      .addCase(fetchPendingAdminListingChanges.fulfilled, (state, action) => {
        state.pendingAdminListingChanges.loading = false;
        state.pendingAdminListingChanges.data = action.payload;
      })
      .addCase(fetchPendingAdminListingChanges.rejected, (state, action) => {
        state.pendingAdminListingChanges.loading = false;
        state.pendingAdminListingChanges.error = action.payload;
      })
      .addCase(acceptAdminListingChange.fulfilled, (state, action) => {
        const { requestId } = action.payload;
        state.pendingAdminListingChanges.data = state.pendingAdminListingChanges.data.filter(
          (request) => request?._id !== requestId
        );
      })
      .addCase(rejectAdminListingChange.fulfilled, (state, action) => {
        const { requestId } = action.payload;
        state.pendingAdminListingChanges.data = state.pendingAdminListingChanges.data.filter(
          (request) => request?._id !== requestId
        );
      })
    // Delete product
      .addCase(deleteProduct.fulfilled, (state, action) => {
        const id = action.payload;
        state.liveProducts.data = state.liveProducts.data.filter(p => p._id !== id);
        state.draftProducts.data = state.draftProducts.data.filter(p => p._id !== id);
        state.allProducts.data = state.allProducts.data.filter(p => p._id !== id);
        state.rejectedProducts.data = state.rejectedProducts.data.filter(p => p._id !== id);
        state.delistProducts.data = state.delistProducts.data.filter(p => p._id !== id);
        state.pendingProducts.data = state.pendingProducts.data.filter(p => p._id !== id);
      })
      .addCase(deleteDraftProduct.fulfilled, (state, action) => {
        const id = action.payload;
        state.draftProducts.data = state.draftProducts.data.filter(p => p._id !== id);
        state.allProducts.data = state.allProducts.data.filter(p => p._id !== id);
      })
      .addCase(delistProduct.fulfilled, (state, action) => {
        const { productId } = action.payload;
        state.liveProducts.data = state.liveProducts.data.filter(p => p._id !== productId);
        state.allProducts.data = state.allProducts.data.filter(p => p._id !== productId);
        state.pendingAdminListingChanges.data = state.pendingAdminListingChanges.data.filter(
          (request) => request?.productId !== productId
        );
      });
  },
});

export const { setActiveTab, triggerRefresh, clearCurrentProduct, resetProductState } = productSlice.actions;
export default productSlice.reducer;
