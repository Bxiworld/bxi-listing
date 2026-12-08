import {
  Box,
  Typography,
  RadioGroup,
  FormControlLabel,
  Radio,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  TextField,
  Select,
  MenuItem,
  CircularProgress,
  Divider,
  Stack,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import React, {
  useEffect,
  useState,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useScrollToTopOnPathname } from '../../../hooks/useScrollToTopOnStepEnter';
import { toast } from 'sonner';
import Swal from 'sweetalert2';
import api from '../../../utils/api';
import ToolTip from '../../../components/ToolTip';
import { Stepper } from '../../AddProduct/AddProductSteps';
import Template from './Template';
import { voucherStyle } from './EditVoucherStyle';
import { styles } from './commonStyle';
import TemplateCustomOptions from './TemplateCustomOptions';
import EditVoucherForm from './EditVoucherForm';
import EditIcon from '@mui/icons-material/Edit';
import * as htmlToImage from 'html-to-image';
import { useAuthUser } from '../../../hooks/useAuthUser';

function dataUrlToBlob(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const commaIndex = dataUrl.indexOf(',');
  const meta = dataUrl.substring(0, commaIndex);
  const base64 = dataUrl.substring(commaIndex + 1);
  const mimeMatch = meta.match(/data:([^;]+);base64/);
  const mimeType = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mimeType });
}

function asFileFromData(data, fileName) {
  let blob = null;
  if (typeof data === 'string') {
    blob = data.startsWith('data:') ? dataUrlToBlob(data) : null;
  } else if (data instanceof Blob) {
    blob = data;
  }
  if (!blob) return null;
  return new File([blob], fileName, { type: blob.type || 'image/png' });
}

function getImageExportErrorMessage(error) {
  if (typeof error === 'string' && error.trim()) return error;
  if (error?.message) return error.message;
  if (error?.target?.src || error?.currentTarget?.src) {
    return `An image could not be embedded in the voucher (${error.target?.src || error.currentTarget?.src}).`;
  }
  if (error?.isTrusted) {
    return 'A voucher image could not be embedded. Check that the uploaded image and company logo have finished loading, then try again.';
  }
  if (error != null) {
    try {
      const details = JSON.stringify(error);
      if (details && details !== '{}') return details;
    } catch {
      return String(error);
    }
  }
  return 'The voucher preview could not be converted to an image.';
}

function waitForImages(element) {
  const images = Array.from(element?.querySelectorAll('img') || []);
  return Promise.all(images.map(image => {
    if (image.complete) return Promise.resolve();
    return new Promise(resolve => {
      image.addEventListener('load', resolve, { once: true });
      image.addEventListener('error', resolve, { once: true });
    });
  }));
}

function resizeImageToVoucherFrame(file) {
  const targetWidth = 960;
  const targetHeight = 640;

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const context = canvas.getContext('2d');
      if (!context) {
        reject(new Error('Image resizing is unavailable.'));
        return;
      }

      // Match object-fit: cover so every uploaded image fills the voucher frame.
      const scale = Math.max(targetWidth / image.naturalWidth, targetHeight / image.naturalHeight);
      const sourceWidth = targetWidth / scale;
      const sourceHeight = targetHeight / scale;
      const sourceX = (image.naturalWidth - sourceWidth) / 2;
      const sourceY = (image.naturalHeight - sourceHeight) / 2;
      context.drawImage(
        image,
        sourceX,
        sourceY,
        sourceWidth,
        sourceHeight,
        0,
        0,
        targetWidth,
        targetHeight,
      );

      canvas.toBlob(blob => {
        if (!blob) {
          reject(new Error('Image could not be resized.'));
          return;
        }
        const resizedFile = new File([blob], file.name, {
          type: file.type,
          lastModified: file.lastModified,
        });
        resolve({ file: resizedFile, preview: canvas.toDataURL(file.type) });
      }, file.type, 0.92);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Image could not be loaded.'));
    };
    image.src = objectUrl;
  });
}

async function uploadVoucherImages(frontData, additionalImages = []) {
  const uploads = [];
  // Front
  const frontFile = asFileFromData(frontData, 'front.png');
  if (!frontFile) throw new Error('Front image not prepared');

  {
    const leftForm = new FormData();
    leftForm.append('file', frontFile, 'front.png');

    const resFront = await api.post('file/upload', leftForm);

    if (!resFront?.data?.file) throw new Error('Front upload failed');
    uploads.push({ id: 'front', url: resFront.data.file, typeOfFile: 'image' });
  }

  // Extra product images follow the voucher cover in the gallery.
  for (const image of additionalImages) {
    const form = new FormData();
    form.append('file', image.file, image.file.name);
    const response = await api.post('file/upload', form);
    if (!response?.data?.file) throw new Error(`Upload failed for ${image.file.name}`);
    uploads.push({ id: `extra-${image.id}`, url: response.data.file, typeOfFile: 'image' });
  }

  return uploads;
}

const VoucherCard = ({ category: flowCategory }) => {
  useScrollToTopOnPathname();
  const { company, companyAvatar } = useAuthUser();
  let id;
  id = useParams().id;
  const navigate = useNavigate();
  const myRefFront = useRef(null);
  const myRefBack = useRef(null);


  const classes = voucherStyle();
  const cls = styles();

  const [gradientColors, setGradientColors] = useState({
    start: '#7c3aed',
    end: '#3b82f6',
  });

  const buildEndToEndVoucherHtml = () => {
    const productName = 'Product';
    const credited = '';
    const dateStr = new Date().toLocaleDateString();
    return `
    <html><body style="font-family: Arial, sans-serif; padding:20px;">
      <h1 style="text-align:center; color:#c64091;">Trade Terms Voucher</h1>
      <p><strong>Product:</strong> ${productName}</p>
      <p><strong>Credited Amount:</strong> ${credited}</p>
      <p><strong>Date:</strong> ${dateStr}</p>
    </body></html>
    `;
  };

  const captureLiveVoucherHtml = () => {
    let liveRoot = null;
    if (value === 'Template1') {
      liveRoot = document.getElementById('voucher-live-preview-front');
    }

    if (liveRoot) {
      return liveRoot.outerHTML;
    }

    liveRoot = document.getElementById('voucher-live-preview');
    return liveRoot ? liveRoot.outerHTML : buildEndToEndVoucherHtml();
  };

  const [dataUrlFront, setDataUrlFront] = useState('');
  const [dataUrlBack, setDataUrlBack] = useState('');
  const [files, setFiles] = useState([]);
  const [additionalProductImages, setAdditionalProductImages] = useState([]);
  const additionalProductImagesRef = useRef([]);
  const [isReadingAdditionalImages, setIsReadingAdditionalImages] = useState(false);
  const [cardBgColor, setCardBgColor] = useState('');
  const [category, setCategory] = useState('');
  const [value, setValue] = useState('Template1');
  const [error, setError] = useState(false);
  const [helperText, setHelperText] = useState('Choose wisely');
  const [open, setOpen] = useState(false);
  const [hoveredText, setHoveredText] = useState('');
  const [productData, setProductData] = useState(null);
  const [checked, setChecked] = useState(null);
  const [invertIconChecked, setInvertIconChecked] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [showSpinner, setShowSpinner] = useState(false);
  const [ListThisProductForAmount, setListThisProductForAmount] =
    useState(null);
  const [ListThisProductForUnitOfTime, setListThisProductForUnitOfTime] =
    useState('Days');
  const [hasStartedTyping, setHasStartedTyping] = useState(false);

  const handleAdditionalImageSelection = async fileList => {
    const remainingSlots = Math.max(0, 2 - additionalProductImagesRef.current.length);
    if (!remainingSlots) {
      toast.error('The voucher gallery is limited to 3 images total, including the voucher cover.');
      return;
    }
    const selectedFiles = Array.from(fileList || []);
    const validFiles = selectedFiles.filter(file => {
      if (!['image/jpeg', 'image/png'].includes(file.type)) {
        toast.error(`${file.name}: choose a JPEG or PNG image.`);
        return false;
      }
      if (file.size > 2 * 1024 * 1024) {
        toast.error(`${file.name}: image must be 2 MB or smaller.`);
        return false;
      }
      return true;
    });
    if (!validFiles.length) return;
    if (validFiles.length > remainingSlots) {
      toast.error('The gallery allows up to 3 images total, including the voucher cover. Only the remaining product image slot will be added.');
    }
    const filesToRead = validFiles.slice(0, remainingSlots);
    setIsReadingAdditionalImages(true);
    try {
      const images = await Promise.all(filesToRead.map(file => new Promise(resolve => {
        resizeImageToVoucherFrame(file).then(resizedImage => {
          resolve({
            id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
            file: resizedImage.file,
            preview: resizedImage.preview,
          });
        }).catch(() => {
          toast.error(`${file.name}: image could not be loaded.`);
          resolve(null);
        });
      })));
      const acceptedImages = images.filter(Boolean);
      if (acceptedImages.length) {
        setAdditionalProductImages(previous => {
          const next = [...previous, ...acceptedImages].slice(0, 2);
          additionalProductImagesRef.current = next;
          return next;
        });
      }
    } finally {
      setIsReadingAdditionalImages(false);
    }
  };

  const removeAdditionalImage = imageId => {
    setAdditionalProductImages(previous => {
      const next = previous.filter(image => image.id !== imageId);
      additionalProductImagesRef.current = next;
      return next;
    });
  };
  // Left Card

  const MAX_VALIDITY_DAYS = 365;
  const MAX_VALIDITY_MONTHS = 12;
  const getValidityMax = unit =>
    unit === 'Months' ? MAX_VALIDITY_MONTHS : MAX_VALIDITY_DAYS;

  /** Keeps typed/pasted values within max for the selected unit (empty allowed). */
  const clampValidityValue = (raw, unit) => {
    const max = getValidityMax(unit);
    if (raw === '' || raw == null) return '';
    const p = Number.parseInt(String(raw), 10);
    if (!Number.isFinite(p)) return String(raw);
    if (p > max) return String(max);
    return String(raw);
  };

  const handleChange = event => {
    const inputValue = event.target.value;
    const unit = ListThisProductForUnitOfTime || 'Days';
    const clamped = clampValidityValue(inputValue, unit);
    setListThisProductForAmount(clamped);
    setHasStartedTyping(true);
    setProductData(prev =>
      prev ? { ...prev, validityOfVoucherValue: clamped } : prev
    );
  };

  const validateInput = (value, unit = ListThisProductForUnitOfTime || 'Days') => {
    const parsedValue = Number.parseInt(value, 10);
    if (!Number.isFinite(parsedValue) || parsedValue <= 0) return false;
    if (unit === 'Months') return parsedValue <= MAX_VALIDITY_MONTHS;
    return parsedValue <= MAX_VALIDITY_DAYS;
  };

  useEffect(() => {
    void GetProductByid();
  }, []);


  const handleRadioChange = event => {
    setValue(event.target.value);
  };

  const handleClose = () => {
    setOpen(false);
  };

  const downloadCardFront = () => {
    if (!myRefFront.current) {
      toast.error('Failed to generate voucher front image');
      return;
    }

    setTimeout(() => {
      const options = {
        quality: 1,
        width: 480,
        height: 320,
        pixelRatio: 2,
        style: {
          transform: 'none',
          backdropFilter: 'none',
        },
        filter: element => {
          if (element.tagName === 'SCRIPT') return false;
          if (
            element.hasAttribute &&
            element.hasAttribute('data-html-to-image')
          ) {
            element.style.backdropFilter = 'none';
            element.style.transform = 'none';
            element.style.transition = 'none';
            element.style.boxShadow = '0 4px 6px -1px rgba(0, 0, 0, 0.1)';
            element.style.removeProperty('transform');
            element.style.removeProperty('box-shadow');
          }
          return true;
        },
        useCORS: true,
        allowTaint: false,
        foreignObjectRendering: false,
        imagePlaceholder: 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=',
        onImageErrorHandler: event => {
          if (event?.currentTarget) event.currentTarget.style.display = 'none';
        },
      };

      waitForImages(myRefFront.current)
        .then(() => htmlToImage.toBlob(myRefFront.current, options))
        .then(blob => {
          if (!blob || blob.size === 0) {
            toast.error(
              'Generated image is empty. Please check the voucher preview.'
            );
            setShowSpinner(false);
            return;
          }
          setDataUrlFront(blob);
        })
        .catch(error => {
          toast.error(
            'Failed to generate voucher front image: ' + getImageExportErrorMessage(error)
          );
          setShowSpinner(false);
        });
    }, 500); // 500ms delay to ensure rendering is complete
  };
  const downloadCardFront2 = () => {
    if (!myRefFront.current) {
      toast.error('Failed to generate voucher front image');
      return;
    }

    setTimeout(() => {
      const options = {
        quality: 1,
        width: 480,
        height: 320,
        pixelRatio: 2,
        style: {
          transform: 'none',
          backdropFilter: 'none',
        },
        filter: element => {
          if (element.tagName === 'SCRIPT') return false;
          if (
            element.hasAttribute &&
            element.hasAttribute('data-html-to-image')
          ) {
            element.style.backdropFilter = 'none';
            element.style.transform = 'none';
            element.style.transition = 'none';
            element.style.boxShadow = '0 4px 6px -1px rgba(0, 0, 0, 0.1)';
            element.style.removeProperty('transform');
            element.style.removeProperty('box-shadow');
          }
          return true;
        },
        useCORS: true,
        allowTaint: false,
        foreignObjectRendering: false,
        imagePlaceholder: 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=',
        onImageErrorHandler: event => {
          if (event?.currentTarget) event.currentTarget.style.display = 'none';
        },
      };

      waitForImages(myRefFront.current)
        .then(() => htmlToImage.toBlob(myRefFront.current, options))
        .then(blob => {
          setDataUrlFront(blob);
        })
        .catch(error => {
          toast.error('Failed to generate voucher front image: ' + getImageExportErrorMessage(error));
          setShowSpinner(false);
        });
    }, 500); // 500ms delay to ensure rendering is complete
  };
  const downloadCardBack = () => {
    if (!myRefBack.current) {
      toast.error('Failed to generate voucher back image');
      return;
    }

    // Add delay to ensure component fully renders with all images/fonts
    setTimeout(() => {
      const options = {
        quality: 1,
        width: 480,
        height: 320,
        pixelRatio: 2,
        style: {
          transform: 'none',
          backdropFilter: 'none',
        },
        filter: element => {
          if (element.tagName === 'SCRIPT') return false;
          if (
            element.hasAttribute &&
            element.hasAttribute('data-html-to-image')
          ) {
            element.style.backdropFilter = 'none';
            element.style.transform = 'none';
            element.style.transition = 'none';
            element.style.boxShadow = '0 4px 6px -1px rgba(0, 0, 0, 0.1)';
            element.style.removeProperty('transform');
            element.style.removeProperty('box-shadow');
          }
          return true;
        },
        useCORS: true,
        allowTaint: false,
        foreignObjectRendering: false,
      };

      htmlToImage
        .toBlob(myRefBack.current, options)
        .then(blob => {
          setDataUrlBack(blob);
        })
        .catch(error => {
          toast.error('Failed to generate voucher back image: ' + getImageExportErrorMessage(error));
          setShowSpinner(false);
        });
    }, 500); // 500ms delay to ensure rendering is complete
  };
  const downloadCardBack2 = () => {
    if (!myRefBack.current) {
      toast.error('Failed to generate voucher back image');
      return;
    }

    // Add delay to ensure component fully renders with all images/fonts
    setTimeout(() => {
      const options = {
        quality: 1,
        width: 480,
        height: 320,
        pixelRatio: 2,
        style: {
          transform: 'none',
          backdropFilter: 'none',
        },
        filter: element => {
          if (element.tagName === 'SCRIPT') return false;
          if (
            element.hasAttribute &&
            element.hasAttribute('data-html-to-image')
          ) {
            element.style.backdropFilter = 'none';
            element.style.transform = 'none';
            element.style.transition = 'none';
            element.style.boxShadow = '0 4px 6px -1px rgba(0, 0, 0, 0.1)';
            element.style.removeProperty('transform');
            element.style.removeProperty('box-shadow');
          }
          return true;
        },
        useCORS: true,
        allowTaint: false,
        foreignObjectRendering: false,
      };

      htmlToImage
        .toBlob(myRefBack.current, options)
        .then(blob => {
          setDataUrlBack(blob);
        })
        .catch(error => {
          toast.error('Failed to generate voucher back image');
          setShowSpinner(false);
        });
    }, 500); // 500ms delay to ensure rendering is complete
  };

  async function GetProductByid() {
    await api
      .get(`product/get_product_byId/${id}`)
      .then(res => {
        if (res?.data?.ProductsVariantions?.at(0)?.validityOfVoucherValue) {
          setShowSpinner(false);
        }
        if (res?.data) {
          let response = res?.data;
          let productDetails = {
            productName: response?.ProductName,
            productSubtitle: response?.ProductSubtitle,
            validityOfVoucherUnit: '',
            validityOfVoucherValue:
              res?.data?.ProductsVariantions?.at(0)?.validityOfVoucherValue,
            pricePerUnit: '',
            redemptionType: response.redemptionType,
            inclusions: response.Inclusions,
            exclusions: response.Exclusions,
            redemptionURL: response?.Link,
            termsAndConditions: response?.TermConditions,
            voucherType:
              localStorage.getItem('digitalData') == 'Offer Specific'
                ? 'Offer Specific'
                : 'Gift Card',
          };
          const loadedUnit =
            response?.ProductsVariantions?.[0]?.validityOfVoucherUnit || 'Days';
          const loadedValue =
            res?.data?.ProductsVariantions?.at(0)?.validityOfVoucherValue;
          const clampedLoadedValue = clampValidityValue(loadedValue, loadedUnit);
          setListThisProductForAmount(clampedLoadedValue);
          if (response?.ProductsVariantions?.length > 0) {
            let variations = response.ProductsVariantions[0];
            productDetails.pricePerUnit = variations.PricePerUnit;
            productDetails.validityOfVoucherUnit =
              variations?.validityOfVoucherUnit || 'Days';
            productDetails.validityOfVoucherValue = clampValidityValue(
              variations?.validityOfVoucherValue,
              productDetails.validityOfVoucherUnit
            );
          } else {
            productDetails.validityOfVoucherUnit =
              productDetails.validityOfVoucherUnit || 'Days';
          }
          setListThisProductForUnitOfTime(productDetails.validityOfVoucherUnit);
          setProductData(productDetails);
        }
      });
  }

  useEffect(() => {
    if (dataUrlFront && isSubmitted) {
      setShowSpinner(true);
      uploadVoucherImages(dataUrlFront, additionalProductImagesRef.current)
        .then(uploaded => {
          // Create properly formatted VoucherImages array from uploaded data
          const voucherImages = uploaded.map(u => ({
            id: u.id,
            url: u.url,
            typeOfFile: u.typeOfFile
          }));

          // Update state for UI
          setFiles(voucherImages);

          const dataTopass = {
            ListThisProductForAmount: ListThisProductForAmount,
            ListThisProductForUnitOfTime: ListThisProductForUnitOfTime,
            VoucherImages: voucherImages,
            id: id,
          };

          return api.post('product/product_mutation', dataTopass);
        })
        .then(response => {
          if (response?.data._id) {
            toast.success('Voucher images uploaded successfully!');
            if (localStorage.getItem('digitalData') === 'Offer Specific') {
              void navigate(`/spacificvoucher/${response?.data._id}`);
            } else {
              void navigate(`/valueandgiftvoucher/${response?.data._id}`);
            }
          } else {
            throw new Error('Product mutation failed - no ID returned');
          }
        })
        .catch(err => {
          toast.error('Failed to upload voucher images. Please try again.');
          setShowSpinner(false);
          setIsSubmitted(false);
          setDataUrlFront('');
          setDataUrlBack('');
        });
    }
  }, [dataUrlFront, isSubmitted]);
  const styleTag = document.createElement('style');
  styleTag.innerHTML = styles2;
  document.head.appendChild(styleTag);
  const uploadTemplate = async () => {
    // First show the SweetAlert confirmation
    const result = await Swal.fire({
      title: 'Note',
      html: 'Once you upload a voucher image, it cannot be changed later.<br><br>Are you sure you want to continue?',
      showCancelButton: true,
      confirmButtonColor: '#c64091',
      cancelButtonColor: '#ffffff',
      confirmButtonText: 'Yes',
      cancelButtonText: 'No',
      allowOutsideClick: false,
      allowEscapeKey: false,
      customClass: {
        popup: 'large-swal-container',
        cancelButton: 'cancel-button-custom',
        confirmButton: 'confirm-button-custom',
        title: 'swal-title',
        htmlContainer: 'swal-text',
      },
      buttonsStyling: true,
      width: '40em',
      padding: '3em',
    });

    // Only proceed if user confirmed
    if (result.isConfirmed) {
      setShowSpinner(true);
      setDataUrlFront('');
      setIsSubmitted(false);
      additionalProductImagesRef.current = additionalProductImages;

      if (value == 'Template1') {
        setIsSubmitted(true);
        downloadCardFront();
      }
      if (value == 'Template3') {
        setIsSubmitted(true);
        downloadCardFront2();
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] py-8">
      <div className="form-container">
        <div className="stepper-layout">
          <aside className="stepper-rail">
            <Stepper currentStep={4} completedSteps={[1, 2, 3]} category={flowCategory} />
          </aside>
          <main className="stepper-content">
            <div className="form-section">
              <Stack sx={{ width: '100%', mb: 2 }}>
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 1.25,
                    rowGap: 1,
                    mb: 2,
                  }}
                >
                  <Typography
                    component="h2"
                    variant="h6"
                    sx={{
                      fontFamily: 'Inter, sans-serif',
                      fontWeight: 700,
                      fontSize: '1.25rem',
                      letterSpacing: '-0.02em',
                      color: '#111827',
                      lineHeight: 1.35,
                      m: 0,
                    }}
                  >
                    Voucher Design & Preview
                  </Typography>
                  <Typography
                    component="span"
                    sx={{
                      fontFamily: 'Inter, sans-serif',
                      fontSize: '0.8125rem',
                      fontWeight: 600,
                      color: '#315794',
                      px: 1.25,
                      py: 0.5,
                      borderRadius: '8px',
                      bgcolor: 'rgba(49, 87, 148, 0.09)',
                      lineHeight: 1.2,
                    }}
                  >
                    {category || 'Voucher'}
                  </Typography>
                  <ToolTip
                    sx={{ ml: { xs: 0, sm: '4px' } }}
                    info={
                      'Go to preview time at which something becomes available to use and purchased by other members on the platform.'
                    }
                  />
                </Box>
                <Divider
                  sx={{
                    borderColor: '#E5E7EB',
                    mx: '-32px',
                    width: 'calc(100% + 64px)',
                  }}
                />
              </Stack>
              <Box
                sx={{
                  width: '100%',
                  height: '100%',
                  maxHeight: '100%',
                  overflowY: 'auto',
                  // bgcolor: "red",
                }}
              >
                <Stack
                  sx={{
                    overflow: 'auto',
                    '::-webkit-scrollbar': {
                      display: 'flex',
                    },
                    '::-webkit-scrollbar-thumb': {
                      dynamic: '#8d8e90',
                      minHeight: '10px',
                      borderRadius: '8px',
                    },
                    '::-webkit-scrollbar-thumb:vertical': {
                      maxHeight: '30px',
                    },
                    maxHeight: 'auto',
                    height: 'auto',
                    p: 1,
                    display: 'flex',
                    flexDirection: 'row',
                    gap: '10px',
                  }}
                >
                  <Box>
                    <Box className={classes.templateHeader}>
                      <Typography
                        className={classes.templateLabel}
                        sx={{ fontSize: '20px', color: '#315794', fontWeight: 600 }}
                      >
                        Voucher Template
                      </Typography>
                      <button
                        className={classes.templateEditIconButton}
                        onClick={() => {
                          setOpen(true);
                        }}
                      >
                        <EditIcon fontSize={'large'} />
                      </button>
                    </Box>
                    <Box sx={{ width: '100%' }}>
                      <div id='voucher-live-preview-front'>
                        <Template
                          cardBgColor={cardBgColor}
                          cardImage={files[0]?.preview}
                          category={category ? category : 0}
                          templateId='Template1'
                          productData={productData}
                          companyLogo={companyAvatar}
                          companyName={company?.CompanyName || company?.companyName}
                          textInverted={checked}
                          iconInverted={invertIconChecked}
                          myRefBack={myRefBack}
                          myRefFront={myRefFront}
                          gradientColors={gradientColors}
                          showExtraImageUpload
                          additionalImages={additionalProductImages}
                          onChooseAdditionalImages={handleAdditionalImageSelection}
                          onRemoveAdditionalImage={removeAdditionalImage}
                        />
                      </div>
                    </Box>
                  </Box>
                  <Box>
                    <TemplateCustomOptions
                      updateFile={e => {
                        setFiles(e);
                      }}
                      updateBGColor={e => {
                        setCardBgColor(e);
                      }}
                      updateIcon={e => {
                        setCategory(e);
                      }}
                      updateTextColor={e => {
                        setChecked(e);
                      }}
                      updateInvertIcon={e => {
                        setInvertIconChecked(e);
                      }}
                      updateGradientColors={colors => {
                        setGradientColors(colors);
                      }}
                    />
                  </Box>
                </Stack>
                <Box className={cls.fieldBox} sx={{ width: '550px', ml: '10px' }}>
                  <Box sx={{ display: 'block', marginBottom: 1 }}>
                    <label
                      htmlFor="list-voucher-days"
                      className={cls.fieldLabel}
                      style={{ fontSize: '16px', display: 'block' }}
                    >
                      List voucher for no of days on platform
                      <span style={{ color: 'red' }}> *</span>
                    </label>
                    <span
                      style={{
                        fontSize: '12px',
                        color: '#6B7A99',
                        fontWeight: 400,
                        fontFamily: 'Poppins',
                        display: 'block',
                        marginTop: '4px',
                      }}
                    >
                      Note: Activation of Voucher after you sell is when the expiry should start
                    </span>
                  </Box>
                  {productData?.validityOfVoucherValue && (
                    <Typography
                      className={cls.fieldLabel}
                      sx={{
                        fontSize: '14px',
                        color: '#C64091',
                        marginBottom: '8px',
                        fontFamily: 'Inter, sans-serif',
                      }}
                    >
                      You have already added validity of Voucher of {productData.validityOfVoucherValue}
                    </Typography>
                  )}
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'stretch',
                      border: '1px solid #E3E3E3',
                      borderRadius: '10px',
                      overflow: 'hidden',
                      backgroundColor: '#FFFFFF',
                      maxWidth: '200px',
                    }}
                  >
                    <TextField
                      id="list-voucher-days"
                      variant='standard'
                      type='number'
                      name='ListThisProductForAmount'
                      placeholder={String(
                        getValidityMax(ListThisProductForUnitOfTime || 'Days')
                      )}
                      inputProps={{
                        min: 1,
                        max:
                          ListThisProductForUnitOfTime === 'Months'
                            ? MAX_VALIDITY_MONTHS
                            : MAX_VALIDITY_DAYS,
                        step: 1,
                      }}
                      InputProps={{
                        disableUnderline: true,
                        style: {
                          fontSize: '14px',
                          padding: '10px 12px',
                          color: '#C64091',
                        },
                      }}
                      value={
                        ListThisProductForAmount ??
                        productData?.validityOfVoucherValue ??
                        ''
                      }
                      onChange={handleChange}
                      className={cls.goLivetextField}
                      error={
                        hasStartedTyping &&
                        !validateInput(
                          ListThisProductForAmount,
                          ListThisProductForUnitOfTime || 'Days'
                        )
                      }
                      helperText={
                        hasStartedTyping &&
                          !validateInput(
                            ListThisProductForAmount,
                            ListThisProductForUnitOfTime || 'Days'
                          )
                          ? ListThisProductForUnitOfTime === 'Months'
                            ? `Please enter valid months (1–${MAX_VALIDITY_MONTHS})!`
                            : `Please enter valid days (1–${MAX_VALIDITY_DAYS})!`
                          : ''
                      }
                      sx={{
                        flex: '1 1 auto',
                        minWidth: 0,
                        '& .MuiFormHelperText-root': { marginTop: '4px' },
                      }}
                    />
                    <Select
                      className={cls.goLiveSelectBox}
                      value={ListThisProductForUnitOfTime || 'Days'}
                      name='ListThisProductForUnitOfTime'
                      onChange={e => {
                        const unit = e.target.value;
                        const current =
                          ListThisProductForAmount ??
                          productData?.validityOfVoucherValue ??
                          '';
                        const clamped = clampValidityValue(current, unit);
                        setListThisProductForUnitOfTime(unit);
                        setListThisProductForAmount(clamped);
                        setProductData(prev =>
                          prev
                            ? {
                              ...prev,
                              validityOfVoucherUnit: unit,
                              validityOfVoucherValue:
                                clamped !== ''
                                  ? clamped
                                  : prev.validityOfVoucherValue,
                            }
                            : prev
                        );
                      }}
                      sx={{
                        minWidth: '90px',
                        fontFamily: 'Poppins',
                        fontSize: '14px',
                        color: '#C64091',
                        '& .MuiOutlinedInput-notchedOutline': { border: 0 },
                        '&.MuiOutlinedInput-root': {
                          borderLeft: '1px solid #E3E3E3',
                          borderRadius: 0,
                        },
                      }}
                    >
                      <MenuItem className={cls.goLiveMenuItems} value='Days'>
                        Days
                      </MenuItem>
                      <MenuItem className={cls.goLiveMenuItems} value='Months'>
                        Months
                      </MenuItem>
                    </Select>
                  </Box>
                </Box>

                <Dialog
                  fullWidth
                  maxWidth='md'
                  open={open}
                  onClose={handleClose}
                  sx={{ zIndex: 100 }}
                >
                  <DialogTitle style={{ background: '#EEF1F6' }}>
                    Edit Content on Voucher
                  </DialogTitle>
                  <DialogContent style={{ background: '#EEF1F6' }}>
                    <Box>
                      <EditVoucherForm
                        cardData={productData}
                        closePopup={() => {
                          setOpen(false);
                        }}
                        updateFormData={e => {
                          setProductData(e);
                        }}
                      />
                    </Box>
                  </DialogContent>
                  {/* <DialogActions>
            <Button onClick={handleClose}>Cancel</Button>
            <Button onClick={null}>Save</Button>
          </DialogActions> */}
                </Dialog>
              </Box>
              <div className={cls.formNavigation}>
                <div
                  className={cls.formNavigationBar}
                  style={{ padding: '0' }}
                >
                  <button className={cls.resetLabel} type="button">
                    &nbsp;
                  </button>
                  <Box
                    sx={{
                      padding: '10px',
                      display: 'flex',
                      gap: '16px',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between'
                    }}
                  >
                    <Button
                      variant="outlined"
                      type="button"
                      onClick={() => navigate(`/${productCategory}/${productCategory === 'hotelsVoucher' ? 'hotelstechinfo' : 'vouchertechinfo'}/${id}`)}
                      sx={{
                        minWidth: 120,
                        height: 40,
                        borderRadius: '10px',
                        borderColor: '#636161',
                        color: '#636161',
                        fontFamily: 'Inter, sans-serif',
                        fontWeight: 600,
                        fontSize: '14px',
                        textTransform: 'none',
                        boxShadow: '0px 2px 4px rgba(0,0,0,0.1)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        '&:hover': {
                          borderColor: '#000',
                          color: '#000',
                          backgroundColor: '#FAFBFD',
                        },
                      }}
                    >
                      <ArrowBackIcon sx={{ fontSize: '18px' }} />
                      Back
                    </Button>
                    <Box
                      sx={{
                        padding: '10px',
                        display: 'flex',
                        gap: '16px',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                      }}
                    >
                      <Button
                        variant="outlined"
                        type="button"
                        onClick={() => {
                          const confirmLeave = window.confirm(
                            'Are you sure you want to cancel the product?'
                          );
                          if (confirmLeave) {
                            void navigate('/home/sellerhub');
                          }
                        }}
                        sx={{
                          minWidth: 120,
                          height: 40,
                          borderRadius: '10px',
                          borderColor: '#636161',
                          color: '#636161',
                          fontFamily: 'Inter, sans-serif',
                          fontWeight: 600,
                          fontSize: '14px',
                          textTransform: 'none',
                          boxShadow: '0px 2px 4px rgba(0,0,0,0.1)',
                          '&:hover': {
                            borderColor: '#000',
                            color: '#000',
                            backgroundColor: '#FAFBFD',
                          },
                        }}
                      >
                        Cancel
                      </Button>
                      <Button
                        disabled={
                          isReadingAdditionalImages ||
                          !value ||
                          !ListThisProductForAmount ||
                          !validateInput(
                            ListThisProductForAmount,
                            ListThisProductForUnitOfTime || 'Days'
                          ) ||
                          files.length === 0
                        }
                        onClick={() => uploadTemplate()}
                        sx={{
                          minWidth: 120,
                          height: 40,
                          borderRadius: '10px',
                          backgroundColor: '#C64091',
                          color: '#fff',
                          fontFamily: 'Inter, sans-serif',
                          fontWeight: 600,
                          fontSize: '14px',
                          textTransform: 'none',
                          '&:hover': {
                            backgroundColor: '#A03375',
                            color: '#fff',
                          },
                          '&.Mui-disabled': {
                            backgroundColor: '#C64091',
                            color: '#fff',
                            opacity: 0.5,
                            pointerEvents: 'none',
                          },
                        }}
                      >
                        {showSpinner ? <CircularProgress size={20} color="inherit" /> : 'Next'}
                      </Button>
                    </Box>
                  </Box>
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
};

export default React.memo(VoucherCard);

const styles2 = `
  .large-swal-container {
    font-family: 'Poppins', sans-serif !important;
    border-radius: 8px !important;
  }
  .swal-title {
    font-size: 24px !important;
    font-weight: 600 !important;
    color: #c64091 !important;
    padding: 1em 0 0.5em !important;
  }
  .swal-text {
    font-size: 18px !important;
    line-height: 1 !important;
    color: #6B7A99 !important;
    padding: 0.5em 2em 1.5em !important;
  }
  .cancel-button-custom {
    font-family: 'Poppins', sans-serif !important;
    font-size: 18px !important;
    padding: 12px 32px !important;
    color: #000000 !important;
    background: #ffffff !important;
    border: 1px solid #c64091 !important;
    border-radius: 4px !important;
    min-width: 120px !important;
    max-height: 48px !important;
  }
  .confirm-button-custom {
    font-family: 'Poppins', sans-serif !important;
    font-size: 18px !important;
    padding: 12px 32px !important;
    border-radius: 4px !important;
    min-width: 120px !important;
    max-height: 48px !important;
  }
  .cancel-button-custom:hover {
    background: #f5f5f5 !important;
  }
  .confirm-button-custom:hover {
    background: #b13a80 !important;
  }
`;
