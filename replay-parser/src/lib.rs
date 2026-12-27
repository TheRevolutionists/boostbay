use std::cell::RefCell;

// The host copies one replay into the input buffer and reads the output before
// terminating its Worker. Pointers remain valid until the next buffer write.
thread_local! {
    static INPUT: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
    static OUTPUT: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
}

#[unsafe(no_mangle)]
pub extern "C" fn input_buffer(size: usize) -> *mut u8 {
    if !(12..=20_000_000).contains(&size) {
        return std::ptr::null_mut();
    }
    INPUT.with(|cell| {
        let mut buffer = cell.borrow_mut();
        buffer.resize(size, 0);
        buffer.as_mut_ptr()
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn parse_replay() -> usize {
    let output = INPUT.with(|cell| {
        let input = cell.borrow();
        // Bound header processing before decoding metadata. Network frames
        // are intentionally skipped by this summary parser.
        let head_size = input.get(..4).and_then(|bytes| bytes.try_into().ok()).map(u32::from_le_bytes);
        if !head_size.is_some_and(|size| (12..=1_000_000).contains(&size)) {
            return Vec::new();
        }
        boxcars::ParserBuilder::new(&input)
            .never_parse_network_data()
            .always_check_crc()
            .parse()
            .ok()
            .and_then(|replay| serde_json::to_vec(&replay.properties).ok())
            .filter(|json| json.len() <= 200_000)
            .unwrap_or_default()
    });
    let length = output.len();
    OUTPUT.with(|cell| cell.replace(output));
    length
}

#[unsafe(no_mangle)]
pub extern "C" fn output_buffer() -> *const u8 {
    OUTPUT.with(|cell| cell.borrow().as_ptr())
}
