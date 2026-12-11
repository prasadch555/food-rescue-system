import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  AccountStatus,
  AppNotification,
  AuditLog,
  BeneficiaryCategory,
  CollectionStatus,
  Complaint,
  DonationPickupContact,
  DonationStatus,
  FoodCategory,
  FoodCollection,
  FoodDistribution,
  FoodDonation,
  FoodRequest,
  FoodType,
  QuantityUnit,
  RequestStatus,
  UserPrivateProfile,
  UserPublicProfile,
  UserRole,
  generateDonationCode,
  generatePickupCode,
  generateSafeId,
  getCategoryImage,
} from '../types/foodbridge';

export interface RegisterProfileInput {
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  phone: string;
  role: UserRole;
  organizationName?: string;
  organizationType?: string;
  ownerManagerName?: string;
  fullAddress: string;
  city: string;
  state?: string;
  pinCode: string;
  latitude?: number;
  longitude?: number;
  registrationNumber?: string;
  fssaiNumber?: string;
  documentNotes?: string;
  serviceAreas?: string;
  beneficiaryCategories?: string;
  peopleServed?: number;
  collectionCapacity?: string;
  hasTransport?: boolean;
  availability?: string;
  preferredArea?: string;
}

export async function registerUserProfile(input: RegisterProfileInput, isAdminUser = false) {
  const path = `users/${input.uid}`;
  try {
    const batch = writeBatch(db);
    let accountStatus = AccountStatus.ACTIVE;
    if (!isAdminUser) {
      if (!input.emailVerified) {
        accountStatus = AccountStatus.EMAIL_VERIFICATION_PENDING;
      } else if (input.role === UserRole.NGO) {
        accountStatus = AccountStatus.PENDING_APPROVAL;
      }
    }

    const publicData = {
      uid: input.uid,
      displayName: input.displayName.trim().slice(0, 120),
      role: isAdminUser ? UserRole.ADMIN : input.role,
      accountStatus,
      organizationName: (input.organizationName || '').trim().slice(0, 160),
      organizationType: (input.organizationType || '').trim().slice(0, 80),
      city: input.city.trim().slice(0, 80),
      state: (input.state || '').trim().slice(0, 80),
      serviceAreas: (input.serviceAreas || '').trim().slice(0, 240),
      beneficiaryCategories: (input.beneficiaryCategories || '').trim().slice(0, 240),
      peopleServed: Math.max(0, Number(input.peopleServed || 0)),
      collectionCapacity: (input.collectionCapacity || '').trim().slice(0, 120),
      hasTransport: Boolean(input.hasTransport),
      availability: (input.availability || '').trim().slice(0, 120),
      verifiedBadge: isAdminUser,
      isSampleData: false,
      latitude: Number(input.latitude ?? 17.385),
      longitude: Number(input.longitude ?? 78.4867),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const privateData = {
      uid: input.uid,
      email: input.email.trim().slice(0, 160),
      phone: input.phone.trim().slice(0, 32),
      fullAddress: input.fullAddress.trim().slice(0, 300),
      pinCode: input.pinCode.trim().slice(0, 16),
      ownerManagerName: (input.ownerManagerName || '').trim().slice(0, 120),
      registrationNumber: (input.registrationNumber || '').trim().slice(0, 80),
      fssaiNumber: (input.fssaiNumber || '').trim().slice(0, 64),
      documentNotes: (input.documentNotes || '').trim().slice(0, 400),
      preferredArea: (input.preferredArea || '').trim().slice(0, 140),
      emailVerified: input.emailVerified,
      updatedAt: serverTimestamp(),
    };

    batch.set(doc(db, 'users', input.uid), publicData);
    batch.set(doc(db, 'users', input.uid, 'private', 'profile'), privateData);

    await batch.commit();

    if (input.emailVerified) {
      await sendNotification({
        recipientUid: input.uid,
        senderUid: input.uid,
        title:
          accountStatus === AccountStatus.PENDING_APPROVAL
            ? 'NGO Registration Submitted'
            : 'Welcome to FoodBridge',
        message:
          accountStatus === AccountStatus.PENDING_APPROVAL
            ? 'Your NGO credentials have been received and are queued for administrator approval.'
            : 'Your FoodBridge account is active. You can now access your dashboard and coordinate food rescues.',
        type: accountStatus === AccountStatus.PENDING_APPROVAL ? 'APPROVAL' : 'SYSTEM',
        relatedId: input.uid,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  publicUpdates: Partial<UserPublicProfile>,
  privateUpdates: Partial<UserPrivateProfile>
) {
  const path = `users/${uid}`;
  try {
    const batch = writeBatch(db);
    if (Object.keys(publicUpdates).length > 0) {
      batch.update(doc(db, 'users', uid), {
        ...publicUpdates,
        updatedAt: serverTimestamp(),
      });
    }
    if (Object.keys(privateUpdates).length > 0) {
      batch.update(doc(db, 'users', uid, 'private', 'profile'), {
        ...privateUpdates,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface CreateDonationInput {
  donorUid: string;
  donorName: string;
  donorRole: 'ORG_DONOR' | 'INDIVIDUAL_DONOR';
  foodName: string;
  category: FoodCategory;
  description: string;
  foodType: FoodType;
  quantity: number;
  quantityUnit: QuantityUnit;
  estimatedMeals: number;
  preparationDatetime: string;
  lastSafeConsumptionDatetime: string;
  pickupDeadline: string;
  storageConditions: string;
  allergenInfo: string;
  safetyDeclared: boolean;
  imageUrl?: string;
  pickupAddress: string;
  pickupArea: string;
  city: string;
  pinCode: string;
  latitude: number;
  longitude: number;
  contactPerson: string;
  contactNumber: string;
  additionalInstructions: string;
}

export async function createFoodDonation(input: CreateDonationInput): Promise<{ id: string; donationCode: string }> {
  const donationId = generateSafeId('don');
  const donationCode = generateDonationCode();
  const path = `donations/${donationId}`;
  try {
    if (!input.safetyDeclared) {
      throw new Error('Food safety declaration must be confirmed before publishing.');
    }
    const safeImg =
      input.imageUrl && (input.imageUrl.startsWith('https://') || input.imageUrl.startsWith('/src/assets/'))
        ? input.imageUrl.trim().slice(0, 500)
        : getCategoryImage(input.category);

    const batch = writeBatch(db);
    batch.set(doc(db, 'donations', donationId), {
      donationCode,
      donorUid: input.donorUid,
      donorName: input.donorName.trim().slice(0, 120),
      donorRole: input.donorRole,
      foodName: input.foodName.trim().slice(0, 120),
      category: input.category,
      description: input.description.trim().slice(0, 600),
      foodType: input.foodType,
      quantity: Number(input.quantity),
      remainingQuantity: Number(input.quantity),
      quantityUnit: input.quantityUnit,
      estimatedMeals: Number(input.estimatedMeals),
      preparationDatetime: input.preparationDatetime.slice(0, 40),
      lastSafeConsumptionDatetime: input.lastSafeConsumptionDatetime.slice(0, 40),
      pickupDeadline: input.pickupDeadline.slice(0, 40),
      storageConditions: input.storageConditions.trim().slice(0, 200),
      allergenInfo: (input.allergenInfo || 'None declared').trim().slice(0, 200),
      safetyDeclared: true,
      imageUrl: safeImg,
      pickupArea: input.pickupArea.trim().slice(0, 140),
      city: input.city.trim().slice(0, 80),
      pinCode: input.pinCode.trim().slice(0, 16),
      latitude: Number(input.latitude),
      longitude: Number(input.longitude),
      additionalInstructions: input.additionalInstructions.trim().slice(0, 400),
      status: DonationStatus.AVAILABLE,
      isSampleData: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'donations', donationId, 'pickupDetails', 'contact'), {
      donorUid: input.donorUid,
      pickupAddress: input.pickupAddress.trim().slice(0, 300),
      contactPerson: input.contactPerson.trim().slice(0, 120),
      contactNumber: input.contactNumber.trim().slice(0, 32),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();

    await sendNotification({
      recipientUid: input.donorUid,
      senderUid: input.donorUid,
      title: `Donation ${donationCode} Published`,
      message: `${input.foodName} (${input.quantity} ${input.quantityUnit}) is now visible to verified NGOs.`,
      type: 'DONATION',
      relatedId: donationId,
    });

    return { id: donationId, donationCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFoodDonation(
  donationId: string,
  updates: Partial<FoodDonation>,
  pickupUpdates?: Partial<DonationPickupContact>
) {
  const path = `donations/${donationId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'donations', donationId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
    if (pickupUpdates && Object.keys(pickupUpdates).length > 0) {
      batch.update(doc(db, 'donations', donationId, 'pickupDetails', 'contact'), {
        ...pickupUpdates,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelFoodDonation(donationId: string) {
  const path = `donations/${donationId}`;
  try {
    await updateDoc(doc(db, 'donations', donationId), {
      status: DonationStatus.CANCELLED,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markDonationDirectlyCompleted(donationId: string) {
  const path = `donations/${donationId}`;
  try {
    await updateDoc(doc(db, 'donations', donationId), {
      remainingQuantity: 0,
      status: DonationStatus.COMPLETED,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function getDonationPickupContact(
  donationId: string
): Promise<DonationPickupContact | null> {
  const path = `donations/${donationId}/pickupDetails/contact`;
  try {
    const snap = await getDoc(doc(db, 'donations', donationId, 'pickupDetails', 'contact'));
    if (!snap.exists()) return null;
    return snap.data() as DonationPickupContact;
  } catch {
    return null;
  }
}

export async function submitFoodRequest(params: {
  donation: FoodDonation;
  ngoUid: string;
  ngoName: string;
  requestedQuantity: number;
  notes: string;
}): Promise<{ requestId: string; pickupCode: string }> {
  const { donation, ngoUid, ngoName, requestedQuantity, notes } = params;
  // Deterministic request key prevents duplicate active requests from the same NGO on the same donation
  const existingCheck = await getDocs(
    query(
      collection(db, 'foodRequests'),
      where('ngoUid', '==', ngoUid),
      limit(100)
    )
  );
  const hasActive = existingCheck.docs.some((d) => {
    const data = d.data();
    return (
      data.donationId === donation.id &&
      (data.status === RequestStatus.REQUEST_SUBMITTED || data.status === RequestStatus.ACCEPTED)
    );
  });
  if (hasActive) {
    throw new Error('Your NGO already has an active request for this food donation.');
  }

  const requestId = generateSafeId('req');
  const pickupCode = generatePickupCode();
  const path = `foodRequests/${requestId}`;

  try {
    await runTransaction(db, async (tx) => {
      const donRef = doc(db, 'donations', donation.id);
      const donSnap = await tx.get(donRef);
      if (!donSnap.exists()) throw new Error('Food donation no longer exists.');
      const donData = donSnap.data() as FoodDonation;
      if (
        donData.status !== DonationStatus.AVAILABLE &&
        donData.status !== DonationStatus.PARTIALLY_CLAIMED
      ) {
        throw new Error('This donation is no longer available for requests.');
      }
      if (requestedQuantity <= 0 || requestedQuantity > donData.remainingQuantity) {
        throw new Error(
          `Requested quantity exceeds remaining available stock (${donData.remainingQuantity} ${donData.quantityUnit}).`
        );
      }

      const ratio = requestedQuantity / Math.max(1, donData.quantity);
      const estMeals = Math.max(1, Math.round(donData.estimatedMeals * ratio));

      tx.set(doc(db, 'foodRequests', requestId), {
        donationId: donation.id,
        donationCode: donData.donationCode,
        foodName: donData.foodName,
        donorUid: donData.donorUid,
        donorName: donData.donorName,
        ngoUid,
        ngoName: ngoName.trim().slice(0, 120),
        requestedQuantity: Number(requestedQuantity),
        approvedQuantity: 0,
        quantityUnit: donData.quantityUnit,
        estimatedMeals: estMeals,
        status: RequestStatus.REQUEST_SUBMITTED,
        pickupCode,
        notes: notes.trim().slice(0, 400),
        isSampleData: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    await sendNotification({
      recipientUid: donation.donorUid,
      senderUid: ngoUid,
      title: `New Food Request (${donation.donationCode})`,
      message: `${ngoName} requested ${requestedQuantity} ${donation.quantityUnit} of ${donation.foodName}.`,
      type: 'REQUEST',
      relatedId: requestId,
    });

    return { requestId, pickupCode };
  } catch (error) {
    if (error instanceof Error && error.message.includes('Requested quantity')) throw error;
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Atomic transaction: approves an NGO's food request, deducts remaining quantity (preventing overbooking),
 * updates donation status, and creates the FoodCollection tracking record with pickup verification code.
 */
export async function approveFoodRequest(params: {
  request: FoodRequest;
  approvedQuantity: number;
  deliveryLocation?: string;
  deliveryLat?: number;
  deliveryLng?: number;
}): Promise<string> {
  const { request, approvedQuantity } = params;
  const collectionId = generateSafeId('col');
  const path = `foodRequests/${request.id}`;

  // Look up the NGO's public hub coordinates so the Donor -> Collector route map uses real locations
  let resolvedDeliveryLocation = params.deliveryLocation;
  let resolvedDeliveryLat = params.deliveryLat;
  let resolvedDeliveryLng = params.deliveryLng;
  try {
    const ngoSnap = await getDoc(doc(db, 'users', request.ngoUid));
    if (ngoSnap.exists()) {
      const ngoData = ngoSnap.data() as UserPublicProfile;
      if (!resolvedDeliveryLocation && (ngoData.organizationName || ngoData.city)) {
        resolvedDeliveryLocation = `${ngoData.organizationName || request.ngoName}${
          ngoData.serviceAreas ? ` — ${ngoData.serviceAreas.split(',')[0].trim()}` : ''
        }${ngoData.city ? `, ${ngoData.city}` : ''}`;
      }
      if (
        resolvedDeliveryLat === undefined &&
        typeof ngoData.latitude === 'number' &&
        ngoData.latitude !== 0
      ) {
        resolvedDeliveryLat = ngoData.latitude;
      }
      if (
        resolvedDeliveryLng === undefined &&
        typeof ngoData.longitude === 'number' &&
        ngoData.longitude !== 0
      ) {
        resolvedDeliveryLng = ngoData.longitude;
      }
    }
  } catch {
    // Non-blocking fallback to default city coordinates
  }

  try {
    await runTransaction(db, async (tx) => {
      const reqRef = doc(db, 'foodRequests', request.id);
      const donRef = doc(db, 'donations', request.donationId);
      const [reqSnap, donSnap] = await Promise.all([tx.get(reqRef), tx.get(donRef)]);

      if (!reqSnap.exists()) throw new Error('Request record not found.');
      if (!donSnap.exists()) throw new Error('Associated donation not found.');

      const reqData = reqSnap.data() as FoodRequest;
      const donData = donSnap.data() as FoodDonation;

      if (reqData.status !== RequestStatus.REQUEST_SUBMITTED) {
        throw new Error('This request has already been processed.');
      }
      if (approvedQuantity <= 0 || approvedQuantity > reqData.requestedQuantity) {
        throw new Error('Approved quantity must be within the requested amount.');
      }
      if (approvedQuantity > donData.remainingQuantity) {
        throw new Error(
          `Insufficient remaining quantity. Only ${donData.remainingQuantity} ${donData.quantityUnit} left.`
        );
      }

      const newRemaining = donData.remainingQuantity - approvedQuantity;
      const newDonationStatus =
        newRemaining === 0 ? DonationStatus.FULLY_CLAIMED : DonationStatus.PARTIALLY_CLAIMED;

      tx.update(donRef, {
        remainingQuantity: newRemaining,
        status: newDonationStatus,
        updatedAt: serverTimestamp(),
      });

      tx.update(reqRef, {
        status: RequestStatus.ACCEPTED,
        approvedQuantity,
        updatedAt: serverTimestamp(),
      });

      const finalDeliveryLat =
        resolvedDeliveryLat !== undefined &&
        Math.abs(resolvedDeliveryLat - donData.latitude) > 0.0005
          ? resolvedDeliveryLat
          : donData.latitude + 0.015;
      const finalDeliveryLng =
        resolvedDeliveryLng !== undefined &&
        Math.abs(resolvedDeliveryLng - donData.longitude) > 0.0005
          ? resolvedDeliveryLng
          : donData.longitude - 0.012;

      tx.set(doc(db, 'collections', collectionId), {
        requestId: request.id,
        donationId: request.donationId,
        donationCode: donData.donationCode,
        foodName: donData.foodName,
        donorUid: donData.donorUid,
        donorName: donData.donorName,
        ngoUid: reqData.ngoUid,
        ngoName: reqData.ngoName,
        volunteerUid: '',
        volunteerName: '',
        collectedQuantity: approvedQuantity,
        distributedQuantity: 0,
        quantityUnit: donData.quantityUnit,
        pickupCode: reqData.pickupCode,
        pickupVerified: false,
        pickupLocation: `${donData.pickupArea}, ${donData.city}`.slice(0, 200),
        deliveryLocation: (resolvedDeliveryLocation || `${reqData.ngoName} Hub, ${donData.city}`).slice(0, 200),
        pickupLat: donData.latitude,
        pickupLng: donData.longitude,
        deliveryLat: finalDeliveryLat,
        deliveryLng: finalDeliveryLng,
        vehicleDetails: '',
        pickupDate: new Date().toISOString().slice(0, 10),
        pickupTime: '',
        collectionStatus: CollectionStatus.ACCEPTED,
        collectionImage: '',
        deliveryImage: '',
        remarks: `Approved ${approvedQuantity} ${donData.quantityUnit}. Present pickup verification code ${reqData.pickupCode} upon arrival.`,
        isSampleData: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    await sendNotification({
      recipientUid: request.ngoUid,
      senderUid: request.donorUid,
      title: `Request Approved — Code ${request.pickupCode}`,
      message: `${request.donorName} approved ${approvedQuantity} ${request.quantityUnit} of ${request.foodName}. Assign a volunteer for pickup.`,
      type: 'COLLECTION',
      relatedId: collectionId,
    });

    return collectionId;
  } catch (error) {
    if (error instanceof Error && (error.message.includes('Insufficient') || error.message.includes('already been'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function rejectFoodRequest(request: FoodRequest, reason: string) {
  const path = `foodRequests/${request.id}`;
  try {
    await updateDoc(doc(db, 'foodRequests', request.id), {
      status: RequestStatus.REJECTED,
      notes: (reason || 'Request declined by donor').slice(0, 400),
      updatedAt: serverTimestamp(),
    });
    await sendNotification({
      recipientUid: request.ngoUid,
      senderUid: request.donorUid,
      title: `Request Declined (${request.donationCode})`,
      message: `${request.donorName} could not fulfill the request for ${request.foodName}. ${reason}`,
      type: 'REQUEST',
      relatedId: request.id,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelFoodRequest(request: FoodRequest) {
  const path = `foodRequests/${request.id}`;
  try {
    await updateDoc(doc(db, 'foodRequests', request.id), {
      status: RequestStatus.CANCELLED,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function assignVolunteerToCollection(params: {
  collectionRecord: FoodCollection;
  volunteerUid: string;
  volunteerName: string;
  vehicleDetails: string;
  pickupDate: string;
  pickupTime: string;
  actorUid: string;
}) {
  const { collectionRecord, volunteerUid, volunteerName, vehicleDetails, pickupDate, pickupTime, actorUid } = params;
  const path = `collections/${collectionRecord.id}`;
  try {
    await updateDoc(doc(db, 'collections', collectionRecord.id), {
      volunteerUid,
      volunteerName: volunteerName.trim().slice(0, 120),
      vehicleDetails: vehicleDetails.trim().slice(0, 120),
      pickupDate: pickupDate.slice(0, 40),
      pickupTime: pickupTime.slice(0, 40),
      collectionStatus:
        collectionRecord.collectionStatus === CollectionStatus.ACCEPTED
          ? CollectionStatus.READY_FOR_PICKUP
          : collectionRecord.collectionStatus,
      updatedAt: serverTimestamp(),
    });

    if (volunteerUid) {
      await sendNotification({
        recipientUid: volunteerUid,
        senderUid: actorUid,
        title: `New Rescue Pickup Assigned (${collectionRecord.donationCode})`,
        message: `${collectionRecord.ngoName} assigned you to collect ${collectionRecord.collectedQuantity} ${collectionRecord.quantityUnit} of ${collectionRecord.foodName} from ${collectionRecord.donorName}.`,
        type: 'COLLECTION',
        relatedId: collectionRecord.id,
      });
    }
    await sendNotification({
      recipientUid: collectionRecord.donorUid,
      senderUid: actorUid,
      title: `Volunteer Assigned (${collectionRecord.donationCode})`,
      message: `${volunteerName} (${vehicleDetails || 'Rescue Transport'}) scheduled pickup for ${pickupDate} ${pickupTime}.`,
      type: 'COLLECTION',
      relatedId: collectionRecord.id,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function verifyPickupAndAdvanceCollection(params: {
  collectionRecord: FoodCollection;
  enteredCode: string;
  actorUid: string;
  remarks?: string;
  collectionImage?: string;
}) {
  const { collectionRecord, enteredCode, actorUid, remarks, collectionImage } = params;
  if (enteredCode.trim().toUpperCase() !== collectionRecord.pickupCode.trim().toUpperCase()) {
    throw new Error('Pickup verification code does not match. Confirm the 6-character code with the donor/NGO.');
  }
  const path = `collections/${collectionRecord.id}`;
  try {
    const updatePayload: Record<string, unknown> = {
      pickupVerified: true,
      collectionStatus: CollectionStatus.PICKED_UP,
      remarks: (remarks || `Pickup verified using code ${collectionRecord.pickupCode}`).slice(0, 400),
      updatedAt: serverTimestamp(),
    };
    if (collectionImage) {
      updatePayload.collectionImage = collectionImage.slice(0, 500);
    }
    await updateDoc(doc(db, 'collections', collectionRecord.id), updatePayload);

    const notifyTargets = [collectionRecord.donorUid, collectionRecord.ngoUid].filter((u) => u !== actorUid);
    for (const target of notifyTargets) {
      await sendNotification({
        recipientUid: target,
        senderUid: actorUid,
        title: `Pickup Verified (${collectionRecord.donationCode})`,
        message: `${collectionRecord.foodName} pickup was verified using code ${collectionRecord.pickupCode} and is now marked Picked Up.`,
        type: 'COLLECTION',
        relatedId: collectionRecord.id,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCollectionStatus(params: {
  collectionRecord: FoodCollection;
  newStatus: CollectionStatus;
  actorUid: string;
  remarks?: string;
  collectionImage?: string;
  deliveryImage?: string;
}) {
  const { collectionRecord, newStatus, actorUid, remarks, collectionImage, deliveryImage } = params;
  const path = `collections/${collectionRecord.id}`;
  try {
    const updates: Record<string, unknown> = {
      collectionStatus: newStatus,
      updatedAt: serverTimestamp(),
    };
    if (remarks !== undefined) updates.remarks = remarks.trim().slice(0, 400);
    if (collectionImage !== undefined) updates.collectionImage = collectionImage.trim().slice(0, 500);
    if (deliveryImage !== undefined) updates.deliveryImage = deliveryImage.trim().slice(0, 500);

    await updateDoc(doc(db, 'collections', collectionRecord.id), updates);

    const notifyTargets = [collectionRecord.donorUid, collectionRecord.ngoUid].filter((u) => u !== actorUid);
    for (const target of notifyTargets) {
      await sendNotification({
        recipientUid: target,
        senderUid: actorUid,
        title: `Collection Update: ${newStatus.replace(/_/g, ' ')}`,
        message: `${collectionRecord.foodName} (${collectionRecord.donationCode}) moved to ${newStatus.replace(/_/g, ' ')}.`,
        type: 'COLLECTION',
        relatedId: collectionRecord.id,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Records partial or complete distribution to beneficiary communities.
 * Marks collection & request COMPLETED only once all collected food is accounted for.
 */
export async function recordFoodDistribution(params: {
  collectionRecord: FoodCollection;
  quantityDistributed: number;
  peopleBenefited: number;
  beneficiaryCategory: BeneficiaryCategory;
  distributionArea: string;
  distributionDate: string;
  volunteerName: string;
  distributionImage?: string;
  remarks: string;
}): Promise<{ distributionId: string; completedCollection: boolean }> {
  const {
    collectionRecord,
    quantityDistributed,
    peopleBenefited,
    beneficiaryCategory,
    distributionArea,
    distributionDate,
    volunteerName,
    distributionImage,
    remarks,
  } = params;

  const distributionId = generateSafeId('dist');
  const path = `distributions/${distributionId}`;
  let completedCollection = false;

  try {
    await runTransaction(db, async (tx) => {
      const colRef = doc(db, 'collections', collectionRecord.id);
      const donRef = doc(db, 'donations', collectionRecord.donationId);
      const reqRef = doc(db, 'foodRequests', collectionRecord.requestId);
      const [colSnap, donSnap] = await Promise.all([tx.get(colRef), tx.get(donRef)]);

      if (!colSnap.exists()) throw new Error('Collection record not found.');
      const colData = colSnap.data() as FoodCollection;
      const remainingToDistribute = colData.collectedQuantity - colData.distributedQuantity;

      if (quantityDistributed <= 0 || quantityDistributed > remainingToDistribute) {
        throw new Error(
          `Distribution quantity exceeds remaining collected food (${remainingToDistribute} ${colData.quantityUnit}).`
        );
      }

      const newDistributedTotal = colData.distributedQuantity + quantityDistributed;
      completedCollection = newDistributedTotal >= colData.collectedQuantity;

      tx.set(doc(db, 'distributions', distributionId), {
        collectionId: collectionRecord.id,
        donationId: colData.donationId,
        donationCode: colData.donationCode,
        foodName: colData.foodName,
        ngoUid: colData.ngoUid,
        ngoName: colData.ngoName,
        volunteerName: (volunteerName || colData.volunteerName || 'NGO Team').trim().slice(0, 120),
        quantityDistributed: Number(quantityDistributed),
        quantityUnit: colData.quantityUnit,
        peopleBenefited: Number(peopleBenefited),
        beneficiaryCategory,
        distributionArea: distributionArea.trim().slice(0, 140),
        distributionDate: distributionDate.slice(0, 40),
        distributionImage: (distributionImage || '').trim().slice(0, 500),
        remarks: remarks.trim().slice(0, 400),
        isSampleData: false,
        createdAt: serverTimestamp(),
      });

      tx.update(colRef, {
        distributedQuantity: newDistributedTotal,
        collectionStatus: completedCollection
          ? CollectionStatus.COMPLETED
          : CollectionStatus.DISTRIBUTED,
        updatedAt: serverTimestamp(),
      });

      if (completedCollection) {
        tx.update(reqRef, {
          status: RequestStatus.COMPLETED,
          updatedAt: serverTimestamp(),
        });
        if (donSnap.exists()) {
          const donData = donSnap.data() as FoodDonation;
          if (donData.remainingQuantity === 0) {
            tx.update(donRef, {
              status: DonationStatus.COMPLETED,
              updatedAt: serverTimestamp(),
            });
          }
        }
      }
    });

    await sendNotification({
      recipientUid: collectionRecord.donorUid,
      senderUid: collectionRecord.ngoUid,
      title: `Meals Distributed to ${beneficiaryCategory}`,
      message: `${collectionRecord.ngoName} distributed ${quantityDistributed} ${collectionRecord.quantityUnit} of ${collectionRecord.foodName}, feeding ${peopleBenefited} people in ${distributionArea}.`,
      type: 'DISTRIBUTION',
      relatedId: distributionId,
    });

    return { distributionId, completedCollection };
  } catch (error) {
    if (error instanceof Error && error.message.includes('exceeds remaining')) throw error;
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function sendNotification(params: {
  recipientUid: string;
  senderUid: string;
  title: string;
  message: string;
  type: AppNotification['type'];
  relatedId: string;
}) {
  const id = generateSafeId('ntf');
  try {
    await setDoc(doc(db, 'notifications', id), {
      recipientUid: params.recipientUid,
      senderUid: params.senderUid,
      title: params.title.slice(0, 120),
      message: params.message.slice(0, 400),
      type: params.type,
      relatedId: params.relatedId.slice(0, 128),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Notification write skipped:', error);
  }
}

export async function markNotificationRead(notificationId: string) {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function submitComplaint(params: {
  reporterUid: string;
  reporterName: string;
  subject: string;
  description: string;
  category: Complaint['category'];
  relatedDonationId?: string;
}) {
  const id = generateSafeId('cmp');
  try {
    await setDoc(doc(db, 'complaints', id), {
      reporterUid: params.reporterUid,
      reporterName: params.reporterName.slice(0, 120),
      subject: params.subject.trim().slice(0, 140),
      description: params.description.trim().slice(0, 800),
      category: params.category,
      relatedDonationId: (params.relatedDonationId || '').slice(0, 128),
      status: 'OPEN',
      adminNotes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `complaints/${id}`);
  }
}

export async function updateComplaintAdmin(
  complaintId: string,
  status: Complaint['status'],
  adminNotes: string,
  actorUid: string,
  actorName: string
) {
  try {
    await updateDoc(doc(db, 'complaints', complaintId), {
      status,
      adminNotes: adminNotes.trim().slice(0, 400),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorUid,
      actorName,
      action: `COMPLAINT_${status}`,
      targetCollection: 'complaints',
      targetId: complaintId,
      details: adminNotes || `Complaint marked ${status}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `complaints/${complaintId}`);
  }
}

export async function submitContactMessage(params: {
  name: string;
  email: string;
  organization: string;
  message: string;
}) {
  const id = generateSafeId('msg');
  try {
    await setDoc(doc(db, 'contactMessages', id), {
      name: params.name.trim().slice(0, 120),
      email: params.email.trim().slice(0, 160),
      organization: params.organization.trim().slice(0, 140),
      message: params.message.trim().slice(0, 1000),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `contactMessages/${id}`);
  }
}

export async function adminUpdateUserStatus(params: {
  targetUser: UserPublicProfile;
  newStatus: AccountStatus;
  verifiedBadge?: boolean;
  actorUid: string;
  actorName: string;
  reason?: string;
}) {
  const { targetUser, newStatus, verifiedBadge, actorUid, actorName, reason } = params;
  const path = `users/${targetUser.uid}`;
  try {
    await updateDoc(doc(db, 'users', targetUser.uid), {
      accountStatus: newStatus,
      verifiedBadge: verifiedBadge !== undefined ? verifiedBadge : newStatus === AccountStatus.ACTIVE,
      updatedAt: serverTimestamp(),
    });

    await sendNotification({
      recipientUid: targetUser.uid,
      senderUid: actorUid,
      title: `Account Status Updated: ${newStatus.replace(/_/g, ' ')}`,
      message:
        reason ||
        (newStatus === AccountStatus.ACTIVE
          ? 'Your organization has been verified and approved by FoodBridge Administration.'
          : `Your account status has been changed to ${newStatus.replace(/_/g, ' ')}.`),
      type: 'APPROVAL',
      relatedId: targetUser.uid,
    });

    await writeAuditLog({
      actorUid,
      actorName,
      action: `USER_STATUS_${newStatus}`,
      targetCollection: 'users',
      targetId: targetUser.uid,
      details: `${targetUser.organizationName || targetUser.displayName} (${targetUser.role}) -> ${newStatus}. ${reason || ''}`.slice(0, 400),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function writeAuditLog(entry: Omit<AuditLog, 'id' | 'createdAt'>) {
  const id = generateSafeId('aud');
  try {
    await setDoc(doc(db, 'auditLogs', id), {
      ...entry,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Audit log skipped:', error);
  }
}

export interface PlatformStats {
  totalDonationsCount: number;
  liveDonationsCount: number;
  sampleDonationsCount: number;
  totalMealsDonated: number;
  totalMealsDistributed: number;
  peopleBenefited: number;
  registeredNgos: number;
  activeDonors: number;
  registeredVolunteers: number;
  hasSampleData: boolean;
}

export async function fetchPublicPlatformSnapshot(): Promise<{
  stats: PlatformStats;
  donations: FoodDonation[];
  ngos: UserPublicProfile[];
  distributions: FoodDistribution[];
}> {
  try {
    const [donSnap, usersSnap, distSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, 'donations'),
          where('status', 'in', [
            DonationStatus.AVAILABLE,
            DonationStatus.PARTIALLY_CLAIMED,
            DonationStatus.FULLY_CLAIMED,
            DonationStatus.COMPLETED,
          ]),
          limit(100)
        )
      ),
      getDocs(
        query(
          collection(db, 'users'),
          where('accountStatus', '==', AccountStatus.ACTIVE),
          limit(150)
        )
      ),
      getDocs(
        query(
          collection(db, 'distributions'),
          where('peopleBenefited', '>', 0),
          orderBy('peopleBenefited', 'desc'),
          limit(60)
        )
      ),
    ]);

    const donations = donSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FoodDonation, 'id'>) }));
    const activeUsers = usersSnap.docs.map((d) => d.data() as UserPublicProfile);
    const distributions = distSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<FoodDistribution, 'id'>),
    }));

    const ngos = activeUsers.filter((u) => u.role === UserRole.NGO);
    const donors = activeUsers.filter(
      (u) => u.role === UserRole.ORG_DONOR || u.role === UserRole.INDIVIDUAL_DONOR
    );
    const volunteers = activeUsers.filter((u) => u.role === UserRole.VOLUNTEER);

    const liveDonationsCount = donations.filter((d) => !d.isSampleData).length;
    const sampleDonationsCount = donations.filter((d) => d.isSampleData).length;

    const stats: PlatformStats = {
      totalDonationsCount: donations.length,
      liveDonationsCount,
      sampleDonationsCount,
      totalMealsDonated: donations.reduce((acc, d) => acc + (d.estimatedMeals || 0), 0),
      totalMealsDistributed: distributions.reduce((acc, d) => acc + (d.quantityDistributed || 0), 0),
      peopleBenefited: distributions.reduce((acc, d) => acc + (d.peopleBenefited || 0), 0),
      registeredNgos: ngos.length,
      activeDonors: donors.length,
      registeredVolunteers: volunteers.length,
      hasSampleData: sampleDonationsCount > 0 || activeUsers.some((u) => u.isSampleData),
    };

    return { stats, donations, ngos, distributions };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'public_snapshot');
  }
}
