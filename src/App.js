import React, { Suspense } from 'react';
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate, useParams } from "react-router-dom";
import { Loader2 } from 'lucide-react';
import { Provider } from 'react-redux';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { store } from './redux/store';

const queryClient = new QueryClient();

/** Legacy hoarding go-live URL → shared media online go-live step. */
function HoardingGoLiveToMediaOnlineRedirect() {
  const { id } = useParams();
  return <Navigate to={`/mediaonline/go-live/${id}?from=hoarding`} replace />;
}

// Layout
import { Layout } from './components/layout/Layout';
import ScrollToTop from './components/ScrollToTop';
import { ProductStepLayout } from './components/ProductStepLayout';

import { AuthGuard } from './components/AuthGuard';
import ListingAccessGuard from './components/guards/ListingAccessGuard';
import { lazyPage } from './utils/lazyPage';

// Pages: each one is downloaded when it is first opened
const SellerHub = lazyPage(() => import('./pages/SellerHub'));
const addProductSteps = () => import('./pages/AddProduct/AddProductSteps');
const GeneralInformation = lazyPage(addProductSteps, 'GeneralInformation');
const ProductInfo = lazyPage(addProductSteps, 'ProductInfo');
const TechInfo = lazyPage(addProductSteps, 'TechInfo');
const GoLive = lazyPage(addProductSteps, 'GoLive');
const ProductPreview = lazyPage(() => import('./pages/ProductPreview'));
const BulkUpload = lazyPage(() => import('./pages/BulkUpload'));
const BulkUploadProcessing = lazyPage(() => import('./pages/BulkUploadProcessing'));
const VoucherForm = lazyPage(() => import('./pages/VoucherForm'));
const AddProductCategorySelect = lazyPage(() => import('./pages/AddProductCategorySelect'));
const PhysicalDigital = lazyPage(() => import('./pages/PhysicalDigital'));
const AddMediaCategoryPage = lazyPage(() => import('./pages/AddMediaCategoryPage'));
const AllCategoriesAdmin = lazyPage(() => import('./pages/AllCategoriesAdmin'));
const EePhysical = lazyPage(() => import('./pages/EePhysical'));

// Media Online Components
const MediaOnlineGeneralInfo = lazyPage(() => import('./pages/MediaOnline/MediaGeneralInfo'));
const MediaOnlineProductInfo = lazyPage(() => import('./pages/MediaOnline/MediaOnlineProductInfo'));
const MediaOnlineTechInfo = lazyPage(() => import('./pages/MediaOnline/MediaOnlineTechInfo'));
const MediaMultiplexProductInfo = lazyPage(() => import('./pages/MediaOnline/MediaMultiplexProductInfo'));
const MediaMultiplexTechInfo = lazyPage(() => import('./pages/MediaOnline/MediaMultiplexTechInfo'));
const MultiplexMediaProductPreview = lazyPage(() => import('./pages/MediaOnline/MultiplexMediaProductPreview'));
const MultiplexGoLive = lazyPage(() => import('./pages/MediaOnline/MultiplexGoLive'));
const DigitalScreensProductInfo = lazyPage(() => import('./pages/MediaOnline/DigitalScreensProductInfo'));
const DigitalScreensTechInfo = lazyPage(() => import('./pages/MediaOnline/DigitalScreensTechInfo'));
const DigitalScreensGoLive = lazyPage(() => import('./pages/MediaOnline/DigitalScreensGoLive'));

// Media Offline Components
const MediaOfflineGeneralInfo = lazyPage(() => import('./pages/MediaOffline/GeneralInformation'));
const MediaOfflineProductInfo = lazyPage(() => import('./pages/MediaOffline/MediaOfflineProductInfo'));
const HoardingProductInfo = lazyPage(() => import('./pages/MediaOffline/HoardingProductInfo'));
const HoardingTechInfo = lazyPage(() => import('./pages/MediaOffline/HoardingTechInfo'));
const HoardingMediaProductPreview = lazyPage(() => import('./pages/MediaOffline/HoardingMediaProductPreview'));
const MediaOfflineTechInfo = lazyPage(() => import('./pages/MediaOffline/MediaOfflineTechInfo'));

// Voucher Components
const HotelsProductInfo = lazyPage(() => import('./pages/Vouchers/HotelsProductInfo'));
const VoucherTechInfo = lazyPage(() => import('./pages/Vouchers/VoucherTechInfo'));
const VoucherDesign = lazyPage(() => import('./pages/Vouchers/EditVoucherTemplate/Voucher'));
const VoucherGoLive = lazyPage(() => import('./pages/Vouchers/VoucherGoLive'));

// Product Categories
const productCategories = [
  'textile', 'electronics', 'realestate', 'fmcg', 'officesupply',
  'lifestyle', 'mobility', 'restaurant', 'others',
  'mediaonline', 'mediaoffline'
];

// Voucher Categories
const voucherCategories = [
  'electronicsVoucher', 'realestateVoucher', 'fmcgVoucher', 'mobilityVoucher', 'officesupplyVoucher',
  'eeVoucher', 'textileVoucher', 'lifestyleVoucher', 'airlineVoucher',
  'qsrVoucher', 'hotelsVoucher', 'otherVoucher'
];

// Bulk Upload Categories (matches spec Section 7.4; officesupply + path casing per bxi-dashboard)
const bulkUploadCategories = [
  { path: 'textilebulkupload', category: 'textile', showProductsPath: 'textileBulkuploadshowproducts' },
  { path: 'electronicbulkupload', category: 'electronics', showProductsPath: 'electronicBulkuploadshowproducts' },
  { path: 'fmcgbulkupload', category: 'fmcg', showProductsPath: 'fmcgBulkuploadshowproducts' },
  { path: 'officesupplybulkupload', category: 'officesupply', showProductsPath: 'officesupplyBulkuploadshowproducts' },
  { path: 'mobilitybulkupload', category: 'mobility', showProductsPath: 'mobilityBulkuploadshowproducts' },
  { path: 'otherbulkupload', category: 'others', showProductsPath: 'otherBulkuploadshowproducts' },
  { path: 'resturantbulkupload', category: 'restaurant', showProductsPath: 'resturantBulkuploadshowproducts' },
  { path: 'mediaonlinebulkupload', category: 'mediaonline', showProductsPath: 'mediaonlineBulkuploadshowproducts' },
  { path: 'mediaofflinebulkupload', category: 'mediaoffline' },
];

function PageLoader() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center" role="status" aria-label="Loading">
      <Loader2 className="h-10 w-10 animate-spin text-[#C64091]" />
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Provider store={store}>
        <BrowserRouter>
          <Layout>
          <AuthGuard>
            <Suspense fallback={<PageLoader />}>
            <Routes>
              {/* Root redirect to Seller Hub */}
              <Route path="/" element={<Navigate to="/sellerhub" replace />} />

              {/* Seller Hub - Main listing page */}
              <Route path="/sellerhub" element={<SellerHub />} />
              <Route path="/myproduct" element={<Navigate to="/sellerhub" replace />} />

              {/* Add Product – category selection (admin: all 12, non-admin: by company type) */}
              <Route
                path="/add-product"
                element={
                  <ListingAccessGuard kind="product">
                    <AddProductCategorySelect />
                  </ListingAccessGuard>
                }
              />
              {/* Physical – Product vs Voucher choice (per bxi-dashboard /physical route) */}
              <Route
                path="/physical"
                element={
                  <ListingAccessGuard kind="listing">
                    <PhysicalDigital />
                  </ListingAccessGuard>
                }
              />
              {/* Admin All Categories – 12 category selection view (admin entry) */}
              <Route
                path="/allcategoriesadmin"
                element={
                  <ListingAccessGuard kind="listing">
                    <AllCategoriesAdmin />
                  </ListingAccessGuard>
                }
              />
              {/* EE Physical – Entertainment vs Events then voucher type (per bxi-dashboard /eephysical) */}
              <Route
                path="/eephysical"
                element={
                  <ListingAccessGuard kind="listing">
                    <EePhysical />
                  </ListingAccessGuard>
                }
              />
              {/* Media Physical – Online vs Offline, Single vs Bulk (per bxi-dashboard MediaOnlinePhysical) */}
              <Route
                path="/media-physical"
                element={
                  <ListingAccessGuard kind="product">
                    <AddMediaCategoryPage />
                  </ListingAccessGuard>
                }
              />

              {/* Add Product Routes - Non-Media Categories */}
              {productCategories.filter(cat => !['mediaonline', 'mediaoffline'].includes(cat)).map((category) => (
                <React.Fragment key={category}>
                  {/* General Info */}
                  <Route
                    path={`/${category}/general-info`}
                    element={
                      <ListingAccessGuard kind="product" category={category}>
                        <ProductStepLayout category={category}>
                          <GeneralInformation category={category} />
                        </ProductStepLayout>
                      </ListingAccessGuard>
                    }
                  />
                  <Route
                    path={`/${category}/general-info/:id`}
                    element={
                      <ListingAccessGuard kind="product" category={category}>
                        <ProductStepLayout category={category}>
                          <GeneralInformation category={category} />
                        </ProductStepLayout>
                      </ListingAccessGuard>
                    }
                  />

                  {/* Product Info */}
                  <Route
                    path={`/${category}/product-info`}
                    element={
                      <ListingAccessGuard kind="product" category={category}>
                        <ProductStepLayout category={category}>
                          <ProductInfo category={category} />
                        </ProductStepLayout>
                      </ListingAccessGuard>
                    }
                  />
                  <Route
                    path={`/${category}/product-info/:id`}
                    element={
                      <ListingAccessGuard kind="product" category={category}>
                        <ProductStepLayout category={category}>
                          <ProductInfo category={category} />
                        </ProductStepLayout>
                      </ListingAccessGuard>
                    }
                  />

                  {/* Tech Info */}
                  <Route
                    path={`/${category}/tech-info`}
                    element={
                      <ListingAccessGuard kind="product" category={category}>
                        <ProductStepLayout category={category}>
                          <TechInfo category={category} />
                        </ProductStepLayout>
                      </ListingAccessGuard>
                    }
                  />
                  <Route
                    path={`/${category}/tech-info/:id`}
                    element={
                      <ListingAccessGuard kind="product" category={category}>
                        <ProductStepLayout category={category}>
                          <TechInfo category={category} />
                        </ProductStepLayout>
                      </ListingAccessGuard>
                    }
                  />

                  {/* Go Live */}
                  <Route
                    path={`/${category}/go-live`}
                    element={
                      <ListingAccessGuard kind="product" category={category}>
                        <ProductStepLayout category={category}>
                          <GoLive category={category} />
                        </ProductStepLayout>
                      </ListingAccessGuard>
                    }
                  />
                  <Route
                    path={`/${category}/go-live/:id`}
                    element={
                      <ListingAccessGuard kind="product" category={category}>
                        <ProductStepLayout category={category}>
                          <GoLive category={category} />
                        </ProductStepLayout>
                      </ListingAccessGuard>
                    }
                  />
                </React.Fragment>
              ))}

              {/* Media Online Routes - Specialized Components */}
              <Route
                path="/mediaonline"
                element={
                  <ListingAccessGuard kind="product" category="mediaonline">
                    <ProductStepLayout category="mediaonline">
                      <MediaOnlineGeneralInfo />
                    </ProductStepLayout>
                  </ListingAccessGuard>
                }
              />
              <Route
                path="/mediaonline/general-info"
                element={
                  <ListingAccessGuard kind="product" category="mediaonline">
                    <ProductStepLayout category="mediaonline">
                      <MediaOnlineGeneralInfo />
                    </ProductStepLayout>
                  </ListingAccessGuard>
                }
              />
              <Route
                path="/mediaonline/general-info/:id"
                element={
                  <ListingAccessGuard kind="product" category="mediaonline">
                    <ProductStepLayout category="mediaonline">
                      <MediaOnlineGeneralInfo />
                    </ProductStepLayout>
                  </ListingAccessGuard>
                }
              />
              <Route
                path="/mediaonline/product-info/:id"
                element={
                  <ListingAccessGuard kind="product" category="mediaonline">
                    <ProductStepLayout category="mediaonline">
                      <MediaOnlineProductInfo />
                    </ProductStepLayout>
                  </ListingAccessGuard>
                }
              />
              <Route
                path="/mediaonline/tech-info/:id"
                element={
                  <ListingAccessGuard kind="product" category="mediaonline">
                    <ProductStepLayout category="mediaonline">
                      <MediaOnlineTechInfo />
                    </ProductStepLayout>
                  </ListingAccessGuard>
                }
              />
              <Route
                path="/mediaonline/go-live/:id"
                element={
                  <ListingAccessGuard kind="product" category="mediaonline">
                    <ProductStepLayout category="mediaonline">
                      <GoLive category="mediaonline" />
                    </ProductStepLayout>
                  </ListingAccessGuard>
                }
              />
              <Route
                path="/mediaonline/multiplexgolive/:id"
                element={
                  <ListingAccessGuard kind="product" category="mediaonline">
                    <ProductStepLayout category="mediaonline">
                      <MultiplexGoLive />
                    </ProductStepLayout>
                  </ListingAccessGuard>
                }
              />

              {/* Media Offline Routes - Specialized Components */}
              <Route
                path="/mediaoffline"
                element={
                  <ListingAccessGuard kind="product" category="mediaoffline">
                    <ProductStepLayout category="mediaoffline">
                      <MediaOfflineGeneralInfo />
                    </ProductStepLayout>
                  </ListingAccessGuard>
                }
              />
              <Route
                path="/mediaoffline/general-info"
                element={
                  <ListingAccessGuard kind="product" category="mediaoffline">
                    <ProductStepLayout category="mediaoffline">
                      <MediaOfflineGeneralInfo />
                    </ProductStepLayout>
                  </ListingAccessGuard>
                }
              />
              <Route
                path="/mediaoffline/general-info/:id"
                element={
                  <ListingAccessGuard kind="product" category="mediaoffline">
                    <ProductStepLayout category="mediaoffline">
                      <MediaOfflineGeneralInfo />
                    </ProductStepLayout>
                  </ListingAccessGuard>
                }
              />
              <Route
                path="/mediaoffline/product-info/:id"
                element={
                  <ListingAccessGuard kind="product" category="mediaoffline">
                    <ProductStepLayout category="mediaoffline">
                      <MediaOfflineProductInfo />
                    </ProductStepLayout>
                  </ListingAccessGuard>
                }
              />
              <Route
                path="/mediaoffline/tech-info/:id"
                element={
                  <ListingAccessGuard kind="product" category="mediaoffline">
                    <ProductStepLayout category="mediaoffline">
                      <MediaOfflineTechInfo />
                    </ProductStepLayout>
                  </ListingAccessGuard>
                }
              />
              <Route
                path="/mediaoffline/go-live/:id"
                element={
                  <ListingAccessGuard kind="product" category="mediaoffline">
                    <ProductStepLayout category="mediaoffline">
                      <GoLive category="mediaoffline" />
                    </ProductStepLayout>
                  </ListingAccessGuard>
                }
              />

              {/* Media-specific subcategory routes (multiplex, digital screens, hoarding) */}
              {/* These routes use specialized components for complex media flows */}
              <Route path="/mediaonline/mediaonlinemultiplexproductinfo/:id" element={<ListingAccessGuard kind="product" category="mediaonline"><MediaMultiplexProductInfo /></ListingAccessGuard>} />
              <Route path="/mediaonline/mediamultiplextechinfo/:id" element={<ListingAccessGuard kind="product" category="mediaonline"><MediaMultiplexTechInfo /></ListingAccessGuard>} />
              <Route path="/mediaonline/mediaonlinedigitalscreensinfo/:id" element={<ListingAccessGuard kind="product" category="mediaonline"><DigitalScreensProductInfo /></ListingAccessGuard>} />
              <Route path="/mediaonline/mediaonlinedigitalscreenstechinfo/:id" element={<ListingAccessGuard kind="product" category="mediaonline"><DigitalScreensTechInfo /></ListingAccessGuard>} />
              <Route path="/mediaonline/digitalscreensgolive/:id" element={<ListingAccessGuard kind="product" category="mediaonline"><DigitalScreensGoLive /></ListingAccessGuard>} />
              <Route path="/mediaoffline/mediaofflinehoardinginfo/:id" element={<ListingAccessGuard kind="product" category="mediaoffline"><HoardingProductInfo /></ListingAccessGuard>} />
              <Route path="/mediaoffline/mediaofflinehoardingtechinfo/:id" element={<ListingAccessGuard kind="product" category="mediaoffline"><HoardingTechInfo /></ListingAccessGuard>} />
              <Route
                path="/mediaoffline/hoardingsgolive/:id"
                element={
                  <ListingAccessGuard kind="product" category="mediaoffline">
                    <HoardingGoLiveToMediaOnlineRedirect />
                  </ListingAccessGuard>
                }
              />
              <Route path="/mediaoffline/mediaofflineproductinfo/:id" element={<ListingAccessGuard kind="product" category="mediaoffline"><MediaOfflineProductInfo /></ListingAccessGuard>} />

              {/* Voucher Routes */}
              <Route
                path="/generalVoucherForm"
                element={
                  <ListingAccessGuard kind="voucher">
                    <VoucherForm />
                  </ListingAccessGuard>
                }
              />
              <Route
                path="/voucher/voucherinfo"
                element={
                  <ListingAccessGuard kind="voucher">
                    <VoucherForm />
                  </ListingAccessGuard>
                }
              />
              <Route
                path="/voucher/voucherinfo/:id"
                element={
                  <ListingAccessGuard kind="voucher">
                    <VoucherForm />
                  </ListingAccessGuard>
                }
              />

              {voucherCategories.map((category) => (
                <React.Fragment key={category}>
                  <Route
                    path={`/${category}/generalinformation`}
                    element={
                      <ListingAccessGuard kind="voucher" category={category}>
                        <ProductStepLayout category={category}>
                          <GeneralInformation category={category} />
                        </ProductStepLayout>
                      </ListingAccessGuard>
                    }
                  />
                  <Route
                    path={`/${category}/generalinformation/:id`}
                    element={
                      <ListingAccessGuard kind="voucher" category={category}>
                        <ProductStepLayout category={category}>
                          <GeneralInformation category={category} />
                        </ProductStepLayout>
                      </ListingAccessGuard>
                    }
                  />
                  {/* Voucher: techinfo shows ProductInfo (price/variants); then user goes to vouchertechinfo for Voucher Information */}
                  <Route
                    path={`/${category}/techinfo`}
                    element={
                      <ListingAccessGuard kind="voucher" category={category}>
                        <ProductStepLayout category={category}>
                          <ProductInfo category={category} />
                        </ProductStepLayout>
                      </ListingAccessGuard>
                    }
                  />
                  <Route
                    path={`/${category}/techinfo/:id`}
                    element={
                      <ListingAccessGuard kind="voucher" category={category}>
                        <ProductStepLayout category={category}>
                          <ProductInfo category={category} />
                        </ProductStepLayout>
                      </ListingAccessGuard>
                    }
                  />
                  <Route
                    path={`/${category}/vouchertechinfo`}
                    element={
                      <ListingAccessGuard kind="voucher" category={category}>
                        <ProductStepLayout category={category}>
                          <VoucherTechInfo category={category} />
                        </ProductStepLayout>
                      </ListingAccessGuard>
                    }
                  />
                  <Route
                    path={`/${category}/vouchertechinfo/:id`}
                    element={
                      <ListingAccessGuard kind="voucher" category={category}>
                        <ProductStepLayout category={category}>
                          <VoucherTechInfo category={category} />
                        </ProductStepLayout>
                      </ListingAccessGuard>
                    }
                  />
                  <Route
                    path={`/${category}/voucherdesign`}
                    element={
                      <ListingAccessGuard kind="voucher" category={category}>
                        <ProductStepLayout category={category}>
                          <VoucherDesign category={category} />
                        </ProductStepLayout>
                      </ListingAccessGuard>
                    }
                  />
                  <Route
                    path={`/${category}/voucherdesign/:id`}
                    element={
                      <ListingAccessGuard kind="voucher" category={category}>
                        <ProductStepLayout category={category}>
                          <VoucherDesign category={category} />
                        </ProductStepLayout>
                      </ListingAccessGuard>
                    }
                  />
                  <Route
                    path={`/${category}/vouchergolive`}
                    element={
                      <ListingAccessGuard kind="voucher" category={category}>
                        <ProductStepLayout category={category}>
                          <VoucherGoLive category={category} />
                        </ProductStepLayout>
                      </ListingAccessGuard>
                    }
                  />
                  <Route
                    path={`/${category}/vouchergolive/:id`}
                    element={
                      <ListingAccessGuard kind="voucher" category={category}>
                        <ProductStepLayout category={category}>
                          <VoucherGoLive category={category} />
                        </ProductStepLayout>
                      </ListingAccessGuard>
                    }
                  />
                  <Route
                    path={`/${category}/golive`}
                    element={
                      <ListingAccessGuard kind="voucher" category={category}>
                        <ProductStepLayout category={category}>
                          <GoLive category={category} />
                        </ProductStepLayout>
                      </ListingAccessGuard>
                    }
                  />
                  <Route
                    path={`/${category}/golive/:id`}
                    element={
                      <ListingAccessGuard kind="voucher" category={category}>
                        <ProductStepLayout category={category}>
                          <GoLive category={category} />
                        </ProductStepLayout>
                      </ListingAccessGuard>
                    }
                  />
                </React.Fragment>
              ))}

              {/* Hotel voucher specific routes - Using specialized HotelsProductInfo */}
              <Route path="/hotelsVoucher/hotelsproductinfo/:id" element={<ListingAccessGuard kind="voucher" category="hotelsVoucher"><ProductStepLayout category="hotelsVoucher"><HotelsProductInfo category="hotelsVoucher" /></ProductStepLayout></ListingAccessGuard>} />
              <Route path="/hotelsVoucher/hotelstechinfo/:id" element={<ListingAccessGuard kind="voucher" category="hotelsVoucher"><ProductStepLayout category="hotelsVoucher"><VoucherTechInfo category="hotelsVoucher" /></ProductStepLayout></ListingAccessGuard>} />
              <Route path="/hotelsVoucher/hotelsdesign/:id" element={<ListingAccessGuard kind="voucher" category="hotelsVoucher"><ProductStepLayout category="hotelsVoucher"><VoucherDesign category="hotelsVoucher" /></ProductStepLayout></ListingAccessGuard>} />
              <Route path="/hotelsVoucher/voucherdesign/:id" element={<ListingAccessGuard kind="voucher" category="hotelsVoucher"><ProductStepLayout category="hotelsVoucher"><VoucherDesign category="hotelsVoucher" /></ProductStepLayout></ListingAccessGuard>} />
              <Route path="/hotelsVoucher/hotelsgolive/:id" element={<ListingAccessGuard kind="voucher" category="hotelsVoucher"><ProductStepLayout category="hotelsVoucher"><VoucherGoLive category="hotelsVoucher" /></ProductStepLayout></ListingAccessGuard>} />

              {/* Bulk Upload Routes */}
              <Route
                path="/bulkuploadproduct"
                element={
                  <ListingAccessGuard kind="product">
                    <BulkUpload />
                  </ListingAccessGuard>
                }
              />
              <Route
                path="/productbulkupload"
                element={
                  <ListingAccessGuard kind="product">
                    <BulkUpload />
                  </ListingAccessGuard>
                }
              />
              <Route
                path="/bulkupload/status"
                element={
                  <ListingAccessGuard kind="product">
                    <BulkUploadProcessing />
                  </ListingAccessGuard>
                }
              />
              {/* URL-addressable variant so a refresh / shared link / "return later"
                  recovers the job by webhook id instead of relying on router state. */}
              <Route
                path="/bulkupload/status/:webhookId"
                element={
                  <ListingAccessGuard kind="product">
                    <BulkUploadProcessing />
                  </ListingAccessGuard>
                }
              />
              {bulkUploadCategories.map(({ path, category, showProductsPath }) => (
                <React.Fragment key={path}>
                  <Route
                    path={`/${path}`}
                    element={
                      <ListingAccessGuard kind="product" category={category}>
                        <BulkUpload category={category} />
                      </ListingAccessGuard>
                    }
                  />
                  {showProductsPath && (
                    <Route
                      path={`/${showProductsPath}`}
                      element={
                        <ListingAccessGuard kind="product" category={category}>
                          <BulkUpload category={category} />
                        </ListingAccessGuard>
                      }
                    />
                  )}
                </React.Fragment>
              ))}
              <Route
                path="/bulkuploadexcelpreview"
                element={
                  <ListingAccessGuard kind="product">
                    <BulkUpload />
                  </ListingAccessGuard>
                }
              />
              <Route
                path="/imageupload"
                element={
                  <ListingAccessGuard kind="product">
                    <BulkUpload category="textile" />
                  </ListingAccessGuard>
                }
              />

              {/* Preview Routes */}
              <Route path="/allproductpreview/:id" element={<ProductPreview />} />
              <Route path="/allvoucherpreview/:id" element={<ProductPreview />} />
              <Route path="/specificvoucherpreview/:id" element={<ProductPreview />} />
              <Route path="/electronicsproductpreview/:id" element={<ProductPreview />} />
              <Route path="/realestateproductpreview/:id" element={<ProductPreview />} />
              <Route path="/RestaurantProductPreview/:id" element={<ProductPreview />} />
              <Route path="/fmcgproductpreview/:id" element={<ProductPreview />} />
              <Route path="/mediaonlineproductpreview/:id" element={<ProductPreview />} />
              <Route path="/multiplexmediaonlineproductpreview/:id" element={<MultiplexMediaProductPreview />} />
              <Route path="/hoardingmediaofflineproductpreview/:id" element={<HoardingMediaProductPreview />} />
              <Route path="/mediaSheetsProductsPreview/:id" element={<ProductPreview />} />
              <Route path="/mobilityproductpreview/:id" element={<ProductPreview />} />
              <Route path="/textilepreviewpage/:id" element={<ProductPreview />} />
              <Route path="/valueandgiftvoucher/:id" element={<ProductPreview />} />
              <Route path="/spacificvoucher/:id" element={<ProductPreview />} />
              <Route path="/textilesvoucherprev/:id" element={<ProductPreview />} />

              {/* Fallback - redirect to seller hub */}
              <Route path="*" element={<Navigate to="/sellerhub" replace />} />
            </Routes>
            </Suspense>
          </AuthGuard>
          </Layout>
        </BrowserRouter>
      </Provider>
    </QueryClientProvider>
  );
}

export default App;
