from app.models.photos import Photo
from app.services.photo_downloads import chunks


def test_archive_partition_counts_header_budget_and_keeps_order():
    photos = [Photo(byte_size=size) for size in (150, 250, 300, 500)]
    assert chunks(photos, 2, 2450) == [photos[:2], photos[2:]]
    assert chunks(photos, 4, 1400) == [[photo] for photo in photos]
    assert chunks(photos, 4, 1139) is None
    assert chunks([photos[-1]], 4, 1140) == [[photos[-1]]]
    assert chunks([], 4, 1140) == []
